import { Miniflare } from "miniflare";
import { deviceApi } from "../app/device.ts";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

test("password accounts, guest upgrade, sessions and privacy", async (t) => {
  const mf = new Miniflare({
    modules: true,
    script: "export default {}",
    d1Databases: ["DB"],
    r2Buckets: ["MEDIA"],
  });
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("DB"),
    bucket = await mf.getR2Bucket("MEDIA");
  for (const name of readdirSync("drizzle")
    .filter((x) => x.endsWith(".sql"))
    .sort()) {
    const statements = readFileSync("drizzle/" + name, "utf8").split(
      "--> statement-breakpoint",
    );
    await db.batch(statements.map((q) => db.prepare(q.trim())));
  }
  const key = () => randomBytes(32).toString("hex");
  const password = key(),
    handle = "tester",
    guest = key(),
    alien = key();
  const post = async (action, body, expected = 200) => {
    const req = new Request(
      "https://glore-chat.lyricalrain4.chatgpt.site/api/device",
      {
        method: "POST",
        headers: { origin: "https://glorecom.github.io" },
        body: JSON.stringify({ ...body, action }),
      },
    );
    const result = await deviceApi(req, db, bucket);
    const raw = await result.text();
    assert.equal(result.status, expected, action + " " + result.status);
    assert.ok(
      !raw.includes(password) &&
        !raw.includes("verifier") &&
        !raw.includes("account") &&
        !raw.includes(guest),
    );
    assert.equal(result.headers.get("cache-control"), "private, no-store");
    return JSON.parse(raw);
  };
  await post("register", { handle, password: "short" }, 400);
  const a = await post("register", { handle: "TeSteR", password });
  assert.match(a.session, /^[0-9a-f]{64}$/);
  const profile = await post("sync", a);
  assert.equal(profile.me.handle, handle);
  assert.equal(profile.rooms.length, 1);
  await post("register", { handle, password }, 409);
  await post(
    "enter",
    { handle, name: handle, color: 2, deviceKey: alien },
    409,
  );
  await post("sync", { session: alien }, 401);
  assert.equal((await post("sync", { deviceKey: a.session })).me, null);
  await post("login", { handle, password: "wrong" }, 403);
  const b = await post("login", { handle: "@TESTER", password });
  assert.notEqual(a.session, b.session);
  assert.equal((await post("sync", b)).me.id, profile.me.id);
  const dbRecord = await db
    .prepare(
      "SELECT verifier,digest FROM chat_passwords JOIN chat_sessions USING(person)",
    )
    .first();
  assert.ok(
    !dbRecord.verifier.includes(password) && dbRecord.digest !== a.session,
  );
  const legacy = await post("enter", {
    deviceKey: guest,
    handle: "old_user",
    name: "Guest",
    color: 3,
  });
  await post("register", { handle: "old_user", password }, 409);
  await post(
    "protect",
    { deviceKey: alien, handle: "old_user", password },
    403,
  );
  const { room } = await post("start", { ...a, people: [legacy.me.id] });
  await post("send", { ...b, room, nonce: crypto.randomUUID(), body: "kept" });
  const attached = await post("protect", { deviceKey: guest, password });
  assert.equal((await post("sync", { deviceKey: guest })).me, null);
  await post("protect", { deviceKey: guest, password }, 403);
  assert.equal((await post("sync", attached)).me.id, legacy.me.id);
  const other = await post("login", { handle: "old_user", password });
  assert.equal(
    (await post("sync", { ...other, room })).messages[0].body,
    "kept",
  );
  const outsider = await post("register", { handle: "third", password });
  await post("sync", { ...outsider, room }, 403);
  const fresh = key();
  await post(
    "changePassword",
    { ...a, password: fresh, currentPassword: "wrong" },
    403,
  );
  const changed = await post("changePassword", {
    ...a,
    password: fresh,
    currentPassword: password,
  });
  await post("sync", a, 401);
  await post("sync", b, 401);
  await post("login", { handle, password }, 403);
  await post("login", { handle, password: fresh });
  assert.equal((await post("sync", changed)).me.id, profile.me.id);
  await post("signout", changed);
  await post("sync", changed, 401);
  await db
    .prepare("UPDATE chat_sessions SET expires=0 WHERE person=?")
    .bind(legacy.me.id)
    .run();
  await post("sync", other, 401);
  for (let n = 0; n < 8; n++)
    await post("login", { handle: "test_limited", password }, 403);
  await post("login", { handle: "test_limited", password }, 429);
});
