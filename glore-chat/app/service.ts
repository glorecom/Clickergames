import {
  reactions,
  formats,
  limit,
  type Person,
  type Room,
  type Note,
} from "./types.ts";

class Failure extends Error {
  code: number;
  constructor(message: string, code = 400) {
    super(message);
    this.code = code;
  }
}
function check(
  test: unknown,
  message = "Недоступно",
  code = 403,
): asserts test {
  if (!test) throw new Failure(message, code);
}
function value(x: unknown) {
  return typeof x === "string" ? x.trim() : "";
}
function label(x: unknown, n = 36) {
  const s = value(x)
    .replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim();
  check(s && s.length <= n, "Укажите имя до " + n + " символов", 400);
  return s;
}
function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
const uid = () => crypto.randomUUID();
const personFields = "id,name,handle,color";
// SQLite lower() is ASCII-only. Match case pairs while treating wildcard characters literally.
function searchPattern(term: string) {
  return (
    "*" +
    Array.from(term, (ch) => {
      if (["[", "*", "?"].includes(ch)) return "[" + ch + "]";
      const lo = ch.toLowerCase(),
        hi = ch.toUpperCase();
      return lo !== hi && lo.length === 1 && hi.length === 1
        ? "[" + lo + hi + "]"
        : ch;
    }).join("") +
    "*"
  );
}
const noteFields =
  "m.id,m.room,m.author,m.body,m.created,m.changed,m.reply,m.file,m.mime";
type Fields = Record<string, unknown>;

export function newProfile(
  db: D1Database,
  user: string,
  person: Person,
  now: number,
) {
  const { id, name, handle, color } = person;
  const saved = uid();
  return [
    db
      .prepare(
        "INSERT INTO profiles(id,account,name,handle,color,seen) VALUES(?,?,?,?,?,?)",
      )
      .bind(id, user, name, handle, color, now),
    db
      .prepare(
        "INSERT INTO rooms(id,kind,title,created,creator) VALUES(?,'saved','Избранное',?,?)",
      )
      .bind(saved, now, id),
    db
      .prepare("INSERT INTO members(room,person,pinned) VALUES(?,?,1)")
      .bind(saved, id),
  ];
}

export async function chatApi(
  req: Request,
  user: string | null,
  db: D1Database,
  bucket: R2Bucket,
  deviceFields?: Fields,
): Promise<Response> {
  try {
    check(user, "Войдите через ChatGPT", 401);
    const sql = (q: string, ...args: any[]) => db.prepare(q).bind(...args);
    const now = Date.now();
    const me = await sql(
      "SELECT " + personFields + ",seen FROM profiles WHERE account=?",
      user,
    ).first<Person>();
    if (req.method === "GET") {
      const file = new URL(req.url).searchParams.get("id") || "";
      check(me && file);
      const data = await sql(
        "SELECT mime FROM messages JOIN members ON members.room=messages.room WHERE file=? AND person=?",
        file,
        me.id,
      ).first<{ mime: string }>();
      check(data, "Вложение недоступно", 404);
      const range = req.headers.get("Range")?.match(/^bytes=(\d+)-(\d*)$/);
      const start = range ? Number(range[1]) : 0;
      const end = range?.[2] ? Number(range[2]) : limit - 1;
      if (start > end || start >= limit)
        return new Response(null, { status: 416 });
      const object = await bucket.get(
        file,
        range
          ? {
              range: {
                offset: start,
                length: Math.min(limit, end - start + 1),
              },
            }
          : undefined,
      );
      check(object, "Нет файла", 404);
      const headers = new Headers({
        "Content-Type": data.mime,
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Accept-Ranges": "bytes",
      });
      if (range)
        headers.set(
          "Content-Range",
          "bytes " +
            start +
            "-" +
            Math.min(end, object.size - 1) +
            "/" +
            object.size,
        );
      if (object.size)
        headers.set(
          "Content-Length",
          String(range ? Math.min(end + 1, object.size) - start : object.size),
        );
      return new Response(object.body, { status: range ? 206 : 200, headers });
    }
    let fields: Fields;
    if (deviceFields) {
      check(req.method === "POST" && user.startsWith("glore-device:"));
      fields = deviceFields;
    } else {
      check(
        req.method === "POST" &&
          req.headers.get("X-Glore") === "chat" &&
          !["cross-site", "same-site"].includes(
            req.headers.get("sec-fetch-site") || "",
          ),
      );
      check(
        Number(req.headers.get("content-length")) <= limit + 65536,
        "Слишком большой файл",
        413,
      );
      const multi = req.headers
        .get("content-type")
        ?.startsWith("multipart/form-data");
      fields = multi
        ? Object.fromEntries(await req.formData())
        : await req.json();
    }
    const { action, room, mid } = fields;
    // A login may arrive twice if the browser lost the first response.
    // Only explicit profile edits can ever change an existing nickname.
    const entering = !!deviceFields && action === "enter";
    if (entering && me) return json({ me });
    if (action === "profile" || entering) {
      const handle = value(fields.handle).replace(/^@/, "").toLowerCase();
      check(
        /^[a-z0-9_]{3,24}$/.test(handle),
        "Ник должен содержать от 3 до 24 латинских букв, цифр или знаков _",
        400,
      );
      const name = label(fields.name);
      const color = Number(fields.color);
      check(
        Number.isInteger(color) && color >= 0 && color < 8,
        "Выберите цвет",
        400,
      );
      const id = me?.id || uid();
      const ops = me
        ? [
            sql(
              "UPDATE profiles SET name=?,handle=?,color=? WHERE id=?",
              name,
              handle,
              color,
              id,
            ),
          ]
        : newProfile(db, user, { id, name, color, handle }, now);
      try {
        await db.batch(ops);
      } catch (err) {
        if (String(err).includes("UNIQUE")) {
          if (entering) {
            const created = await sql(
              "SELECT " + personFields + " FROM profiles WHERE account=?",
              user,
            ).first<Person>();
            if (created) return json({ me: created });
          }
          return json({ error: "Этот ник уже занят. Попробуйте другой." }, 409);
        }
        throw err;
      }
      return json({ me: { id, name, color, handle } });
    }
    if (!me && action === "sync")
      return json({ me: null, rooms: [], messages: [], room: "", more: false });
    check(me, "Сначала создайте профиль", 403);
    const id = me.id;
    if (action === "find") {
      const term = value(fields.term).replace(/^@/, "").toLowerCase();
      if (!/^[a-z0-9_]{2,24}$/.test(term)) return json([]);
      return json(
        (
          await sql(
            "SELECT " +
              personFields +
              " FROM profiles WHERE id<>? AND handle GLOB ? ORDER BY length(handle),handle LIMIT 12",
            id,
            term + "*",
          ).all()
        ).results,
      );
    }
    if (action === "start") {
      const ids = [
        ...new Set(
          Array.isArray(fields.people) ? fields.people.map(value) : [],
        ),
      ].filter((x) => x && x !== id);
      check(
        ids.length >= 1 && ids.length <= 19,
        "Выберите от 1 до 19 собеседников",
        400,
      );
      const group = !!fields.group;
      check(group || ids.length === 1);
      const title = group ? label(fields.title, 56) : "";
      const pair = group ? null : [id, ids[0]].sort().join("/");
      const rid = uid();
      const previous = async () =>
        pair &&
        (
          await sql("SELECT id FROM rooms WHERE pair=?", pair).first<{
            id: string;
          }>()
        )?.id;
      const existing = await previous();
      if (existing) return json({ room: existing });
      const rate = await sql(
        "SELECT COUNT(*) AS n FROM rooms WHERE creator=? AND created>?",
        id,
        now - 60000,
      ).first<{ n: number }>();
      check(
        (rate?.n || 0) < 12,
        "Слишком много новых чатов. Подождите минуту.",
        429,
      );
      const valid = await sql(
        "SELECT COUNT(*) AS n FROM profiles WHERE id IN (" +
          ids.map(() => "?").join(",") +
          ")",
        ...ids,
      ).first<{ n: number }>();
      check(valid?.n === ids.length, "Пользователь не найден", 404);
      try {
        await db.batch([
          sql(
            "INSERT INTO rooms(id,kind,title,pair,created,creator) VALUES(?,?,?,?,?,?)",
            rid,
            group ? "group" : "direct",
            title,
            pair,
            now,
            id,
          ),
          ...[id, ...ids].map((p) =>
            sql("INSERT INTO members(room,person) VALUES(?,?)", rid, p),
          ),
        ]);
      } catch (err) {
        const found = await previous();
        if (found) return json({ room: found });
        throw err;
      }
      return json({ room: rid });
    }
    const membership =
      typeof room === "string" && room
        ? await sql(
            "SELECT lastRead FROM members WHERE person=? AND room=?",
            id,
            room,
          ).first<{ lastRead: number }>()
        : null;
    const history = (rid: string, before: number, term: string) =>
      sql(
        "SELECT " +
          noteFields +
          ",q.body AS quote,q.author AS quotedBy,q.mime AS quoteMime," +
          "(SELECT json_group_object(person,emoji) FROM reactions WHERE mid=m.id) AS react " +
          "FROM messages m LEFT JOIN messages q ON q.id=m.reply AND q.room=m.room " +
          "WHERE m.room=? AND m.id<? " +
          (term ? "AND m.body GLOB ? " : "") +
          "ORDER BY m.id DESC LIMIT 51",
        rid,
        before,
        ...(term ? [searchPattern(term)] : []),
      );
    const page = (rows: any[]) => ({
      messages: rows
        .slice(0, 50)
        .reverse()
        .map((m) => ({ ...m, react: JSON.parse(m.react || "{}") })),
      more: rows.length > 50,
    });
    if (action === "sync") {
      check(!room || membership);
      if (now - (me.seen || 0) > 20000)
        await sql("UPDATE profiles SET seen=? WHERE id=?", now, id).run();
      if (
        membership &&
        Number.isSafeInteger(fields.read) &&
        Number(fields.read) > membership.lastRead
      ) {
        await sql(
          "UPDATE members SET lastRead=max(lastRead,?) WHERE person=? AND room=? AND EXISTS(SELECT 1 FROM messages WHERE room=? AND id=?)",
          fields.read,
          id,
          room,
          room,
          fields.read,
        ).run();
      }
      const queries = [
        sql(
          "SELECT r.id,r.kind,r.title,r.created,b.pinned," +
            "(SELECT COUNT(*) FROM messages z WHERE z.room=b.room AND z.id>b.lastRead AND z.author<>b.person) AS unread," +
            "m.id AS mid,m.created AS sent,m.author,m.mime,substr(m.body,1,160) AS body " +
            "FROM members b JOIN rooms r ON r.id=b.room LEFT JOIN messages m ON m.id=(SELECT max(id) FROM messages WHERE room=b.room) " +
            "WHERE b.person=? ORDER BY b.pinned DESC,coalesce(m.created,r.created) DESC",
          id,
        ),
        sql(
          "SELECT p.id,p.name,p.handle,p.color,p.seen,t.room,t.lastRead,t.typing FROM members a JOIN members t ON t.room=a.room JOIN profiles p ON p.id=t.person WHERE a.person=?",
          id,
        ),
      ];
      if (membership)
        queries.push(history(String(room), Number.MAX_SAFE_INTEGER, ""));
      const [list, who, notes] = await db.batch<any>(queries);
      const byRoom = new Map<string, Person[]>();
      for (const { room: rid, ...p } of who.results) {
        if (!byRoom.has(rid)) byRoom.set(rid, []);
        byRoom.get(rid)!.push(p);
      }
      const rooms: Room[] = list.results.map(
        ({ mid, sent, author, body, mime, ...r }) => ({
          ...r,
          people: byRoom.get(r.id),
          last: mid
            ? { id: mid, created: sent, author, body, mime, room: r.id }
            : undefined,
        }),
      );
      return json({
        me,
        rooms,
        room: room || "",
        ...page(notes?.results || []),
      });
    }
    check(membership && typeof room === "string");
    if (action === "history")
      return json(
        page(
          (
            await history(
              room,
              Number(fields.before) || Number.MAX_SAFE_INTEGER,
              value(fields.term).slice(0, 100),
            ).all()
          ).results,
        ),
      );
    if (action === "pin" || action === "typing") {
      await (
        action === "pin"
          ? sql(
              "UPDATE members SET pinned=1-pinned WHERE person=? AND room=?",
              id,
              room,
            )
          : sql(
              "UPDATE members SET typing=? WHERE person=? AND room=?",
              now,
              id,
              room,
            )
      ).run();
      return json({ ok: true });
    }
    const body = value(fields.body);
    check(body.length <= 4000, "Сообщение длиннее 4000 символов", 400);
    if (action === "send") {
      const nonce = value(fields.nonce);
      check(nonce.length >= 8 && nonce.length <= 70);
      const file = fields.file instanceof File ? fields.file : null;
      check(body || file, "Введите сообщение", 400);
      const rate = await sql(
        "SELECT count(*) AS n,count(file) AS uploads FROM messages WHERE author=? AND created>?",
        id,
        now - 60000,
      ).first<{ n: number; uploads: number }>();
      check(
        !rate || (rate.n < 60 && (!file || rate.uploads < 10)),
        "Слишком много отправок. Подождите минуту.",
        429,
      );
      if (fields.reply)
        check(
          await sql(
            "SELECT id FROM messages WHERE room=? AND id=?",
            room,
            Number(fields.reply),
          ).first(),
          "Исходное сообщение удалено",
          404,
        );
      const key = file ? uid() : null,
        mime = file?.type.split(";")[0] || null;
      if (file && key) {
        check(
          file.size > 0 && file.size <= limit && mime && formats.includes(mime),
          "Нужна фотография или аудио до 6 МБ",
          400,
        );
        await bucket.put(key, await file.arrayBuffer());
      }
      try {
        await db.batch([
          sql(
            "INSERT INTO messages(room,author,body,created,reply,file,mime,nonce) VALUES(?,?,?,?,?,?,?,?)",
            room,
            id,
            body,
            now,
            Number(fields.reply) || null,
            key,
            mime,
            nonce,
          ),
          sql(
            "UPDATE members SET typing=0 WHERE person=? AND room=?",
            id,
            room,
          ),
        ]);
      } catch (err) {
        if (key) await bucket.delete(key);
        if (
          String(err).includes("UNIQUE") &&
          (await sql(
            "SELECT id FROM messages WHERE author=? AND room=? AND nonce=?",
            id,
            room,
            nonce,
          ).first())
        )
          return json({ ok: true });
        throw err;
      }
      return json({ ok: true });
    }
    check(Number.isSafeInteger(mid));
    const msg = await sql(
      "SELECT id,author,file FROM messages WHERE id=? AND room=?",
      mid,
      room,
    ).first<Note>();
    check(msg, "Сообщение недоступно", 404);
    if (action === "react") {
      const emoji = value(fields.emoji);
      check(!emoji || reactions.includes(emoji));
      if (emoji)
        await sql(
          "INSERT INTO reactions(mid,person,emoji) VALUES(?,?,?) ON CONFLICT(mid,person) DO UPDATE SET emoji=excluded.emoji",
          mid,
          id,
          emoji,
        ).run();
      else
        await sql(
          "DELETE FROM reactions WHERE mid=? AND person=?",
          mid,
          id,
        ).run();
      return json({ ok: true });
    }
    check(msg.author === id);
    if (action === "edit") {
      check(body || msg.file, "Введите текст", 400);
      await sql(
        "UPDATE messages SET body=?,changed=? WHERE author=? AND id=? AND room=?",
        body,
        now,
        id,
        mid,
        room,
      ).run();
    } else if (action === "delete") {
      await db.batch([
        sql("DELETE FROM reactions WHERE mid=?", mid),
        sql(
          "DELETE FROM messages WHERE id=? AND author=? AND room=?",
          mid,
          id,
          room,
        ),
      ]);
      if (msg.file) await bucket.delete(msg.file);
    } else throw new Failure("Неизвестное действие");
    return json({ ok: true });
  } catch (e) {
    if (e instanceof Failure) return json({ error: e.message }, e.code);
    if (e instanceof SyntaxError || e instanceof TypeError)
      return json({ error: "Не удалось обработать запрос" }, 400);
    return json(
      { error: "Не удалось выполнить действие. Повторите ещё раз." },
      500,
    );
  }
}
