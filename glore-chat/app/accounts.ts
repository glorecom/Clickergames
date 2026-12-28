import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { Buffer } from "node:buffer";
import { newProfile } from "./service.ts";

type Fields = Record<string, unknown>;
const validKey = (x: unknown): x is string =>
  typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const random = () => randomBytes(32).toString("hex");
const tokenId = (s: string) => digest("glore-session-v1/" + s);
const month = 30 * 24 * 60 * 60 * 1000;
const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const expired = () => error("Сеанс завершён. Войдите снова.", 401);
const wrong = () => error("Неверный ник или пароль.", 403);
const taken = () =>
  error("Этот ник уже занят. Войдите или выберите другой ник.", 409);
const slow = () =>
  error("Слишком много попыток. Попробуйте через 10 минут.", 429);

// Versioned scrypt parameters. Each stored verifier gets its own random salt.
function derive(password: string, salt: string) {
  return scryptSync(password.normalize("NFC"), salt, 32, {
    N: 16384,
    r: 8,
    p: 5,
  });
}
function encode(password: string) {
  const salt = randomBytes(16).toString("hex");
  return ["s1", salt, derive(password, salt).toString("hex")].join("$");
}
function verify(password: string, encoded?: string) {
  const [version, salt, expected] = (encoded || "").split("$");
  const actual = derive(password, salt || "0".repeat(32));
  const compare = Buffer.from(expected || "0".repeat(64), "hex");
  return (
    compare.length === actual.length &&
    timingSafeEqual(actual, compare) &&
    version === "s1"
  );
}

async function allow(db: D1Database, req: Request, scope: string, now: number) {
  const ip = req.headers.get("cf-connecting-ip");
  const buckets: [string, number][] = [[scope, 8]];
  if (ip) buckets.push(["network/" + ip, 50]);
  const ops = buckets.map(([name]) =>
    db
      .prepare(
        "INSERT INTO chat_attempts(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count",
      )
      .bind(digest(name), now + 600000, now, now),
  );
  const rows = await db.batch<{ count: number }>([
    ...ops,
    db
      .prepare(
        "DELETE FROM chat_attempts WHERE bucket IN (SELECT bucket FROM chat_attempts WHERE expires<=? LIMIT 50)",
      )
      .bind(now),
    db
      .prepare(
        "DELETE FROM chat_sessions WHERE digest IN (SELECT digest FROM chat_sessions WHERE expires<=? LIMIT 50)",
      )
      .bind(now),
  ]);
  return buckets.every(([, limit], i) => rows[i].results[0]?.count <= limit);
}

// Guest capability, password session and ChatGPT identity are separate namespaces.
// Only a server-resolved account string reaches the existing room access checks.
export async function resolveAccount(
  req: Request,
  db: D1Database,
  fields: Fields,
): Promise<string | Response> {
  const { action, deviceKey, session, password, currentPassword } = fields;
  delete fields.deviceKey;
  delete fields.session;
  delete fields.password;
  delete fields.currentPassword;
  const now = Date.now();
  const sql = (q: string, ...args: (string | number)[]) =>
    db.prepare(q).bind(...args);
  const guest = validKey(deviceKey)
    ? "glore-device:" + digest("glore-device-v1/" + deviceKey)
    : "";
  const login = action === "login",
    signup = action === "register",
    attach = action === "protect",
    change = action === "changePassword";
  if (session !== undefined && deviceKey !== undefined) return expired();
  if (action === "signout") {
    if (!validKey(session)) return expired();
    await sql(
      "DELETE FROM chat_sessions WHERE digest=?",
      tokenId(session),
    ).run();
    return Response.json({ ok: true });
  }
  if (!login && !signup && !attach && !change) {
    if (session === undefined) return guest || expired();
    if (!validKey(session)) return expired();
    const row = await sql(
      "SELECT p.account FROM chat_sessions s JOIN profiles p ON p.id=s.person WHERE s.digest=? AND s.expires>?",
      tokenId(session),
      now,
    ).first<{ account: string }>();
    return row?.account || expired();
  }
  if (typeof password !== "string" || password.length > 256)
    return error("Проверьте длину пароля.");
  const length = Array.from(password.normalize("NFC")).length;
  if (!login && (!password.trim() || length < 15 || length > 128))
    return error("Пароль должен содержать от 15 до 128 символов.");
  const handle =
    typeof fields.handle === "string"
      ? fields.handle.trim().replace(/^@/, "").toLowerCase()
      : "";
  if ((login || signup) && !/^[a-z0-9_]{3,24}$/.test(handle))
    return error(
      "Ник должен содержать от 3 до 24 латинских букв, цифр или знаков _.",
    );
  const token = random();
  const ticket = tokenId(token);
  const success = () => Response.json({ session: token });
  if (login) {
    if (!(await allow(db, req, "login/" + handle, now))) return slow();
    const row = await sql(
      "SELECT p.id,c.verifier FROM profiles p JOIN chat_passwords c ON p.id=c.person WHERE p.handle=?",
      handle,
    ).first<{ id: string; verifier: string }>();
    if (!verify(password, row?.verifier) || !row) return wrong();
    const [created] = await db.batch([
      sql(
        "INSERT INTO chat_sessions(digest,person,expires) SELECT ?,c.person,? FROM chat_passwords c JOIN profiles p ON c.person=p.id WHERE c.person=? AND c.verifier=? AND p.handle=?",
        ticket,
        now + month,
        row.id,
        row.verifier,
        handle,
      ),
      sql(
        "DELETE FROM chat_attempts WHERE bucket=?",
        digest("login/" + handle),
      ),
    ]);
    if (!created.meta.changes) return wrong();
    return success();
  }
  if (change) {
    if (!validKey(session)) return expired();
    if (typeof currentPassword !== "string" || currentPassword.length > 256)
      return wrong();
    const row = await sql(
      "SELECT c.person,c.verifier FROM chat_sessions s JOIN chat_passwords c ON s.person=c.person WHERE s.digest=? AND s.expires>?",
      tokenId(session),
      now,
    ).first<{ person: string; verifier: string }>();
    if (!row) return expired();
    if (!(await allow(db, req, "change/" + row.person, now))) return slow();
    if (!verify(currentPassword, row.verifier))
      return error("Текущий пароль неверный.", 403);
    if (password.normalize("NFC") === currentPassword.normalize("NFC"))
      return error("Придумайте новый пароль.");
    const fresh = encode(password);
    const [updated] = await db.batch([
      sql(
        "UPDATE chat_passwords SET verifier=? WHERE person=? AND verifier=? AND EXISTS (SELECT 1 FROM chat_sessions WHERE digest=? AND person=? AND expires>?)",
        fresh,
        row.person,
        row.verifier,
        tokenId(session),
        row.person,
        now,
      ),
      sql(
        "DELETE FROM chat_sessions WHERE person=? AND EXISTS (SELECT 1 FROM chat_passwords WHERE person=? AND verifier=?)",
        row.person,
        row.person,
        fresh,
      ),
      sql(
        "INSERT INTO chat_sessions(digest,person,expires) SELECT ?,person,? FROM chat_passwords WHERE person=? AND verifier=?",
        ticket,
        now + month,
        row.person,
        fresh,
      ),
    ]);
    return updated.meta.changes ? success() : expired();
  }

  const account = "glore-device:protected/" + crypto.randomUUID();
  const ops: D1PreparedStatement[] = [];
  let id: string;
  if (attach) {
    if (!guest) return expired();
    const me = await sql(
      "SELECT id FROM profiles WHERE account=?",
      guest,
    ).first<{ id: string }>();
    if (!me) return error("Сначала откройте свой гостевой профиль.", 403);
    id = me.id;
    if (!(await allow(db, req, "protect/" + id, now))) return slow();
    // Changing the account invalidates every copy of the old browser key.
    ops.push(
      sql(
        "UPDATE profiles SET account=? WHERE id=? AND account=?",
        account,
        id,
        guest,
      ),
    );
  } else {
    if (!(await allow(db, req, "register/" + handle, now))) return slow();
    if (await sql("SELECT id FROM profiles WHERE handle=?", handle).first())
      return taken();
    id = crypto.randomUUID();
    ops.push(
      ...newProfile(
        db,
        account,
        { id, name: handle, handle, color: randomBytes(1)[0] % 8 },
        now,
      ),
    );
  }
  ops.push(
    sql(
      "INSERT INTO chat_passwords(person,verifier) VALUES(?,?)",
      id,
      encode(password),
    ),
    sql(
      "INSERT INTO chat_sessions(digest,person,expires) VALUES(?,?,?)",
      ticket,
      id,
      now + month,
    ),
  );
  try {
    await db.batch(ops);
  } catch (e) {
    if (String(e).includes("UNIQUE"))
      return attach
        ? error("У профиля уже есть пароль. Войдите снова.", 409)
        : taken();
    throw e;
  }
  return success();
}
