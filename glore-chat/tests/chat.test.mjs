import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { chatApi } from "../app/service.ts";

function setup() {
  const raw = new DatabaseSync(":memory:");
  for (const name of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    raw.exec(readFileSync("drizzle/" + name, "utf8"));
  const db = {
    prepare(query) {
      const ps = raw.prepare(query);
      return {
        bind(...args) {
          return {
            first: () => ps.get(...args),
            all: () => ({ results: ps.all(...args) }),
            run: () => ps.run(...args),
          };
        },
      };
    },
    batch(queries) {
      raw.exec("BEGIN");
      try {
        const results = queries.map((q) => q.all());
        raw.exec("COMMIT");
        return results;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
  const storage = new Map();
  const bucket = {
    put: (k, body) => storage.set(k, { body }),
    get: (k) => storage.get(k),
    delete: (k) => storage.delete(k),
  };
  return async (user, action, fields = {}, expected = 200) => {
    const get = action === "file";
    let body;
    if (fields.file) {
      body = new FormData();
      for (const [k, v] of Object.entries({ action, ...fields }))
        body.append(k, v);
    } else if (!get) body = JSON.stringify({ action, ...fields });
    const req = new Request(
      "https://example.test/api/" + (get ? "file?id=" + fields.key : "chat"),
      { method: get ? "GET" : "POST", headers: { "X-Glore": "chat" }, body },
    );
    const res = await chatApi(req, user, db, bucket);
    const data = get && res.ok ? await res.text() : await res.json();
    assert.equal(
      res.status,
      expected,
      action + " " + JSON.stringify(data).slice(0, 200),
    );
    return data;
  };
}
test("private rooms, groups, history and attachments", async () => {
  const call = setup();
  const profile = (user, handle = user, code = 200) =>
    call(user, "profile", { name: handle, handle, color: 2 }, code).then(
      (r) => r.me,
    );
  await call(null, "sync", {}, 401);
  const a = await profile("alice"),
    b = await profile("bob"),
    c = await profile("cathy");
  await profile("fourth", "ALICE", 409);
  assert.equal((await call("bob", "find", { term: "@ali" }))[0].id, a.id);
  const saved = (await call("alice", "sync")).rooms[0].id;
  await call("bob", "sync", { room: saved }, 403);
  const { room } = await call("alice", "start", { people: [b.id] });
  assert.equal((await call("bob", "start", { people: [a.id] })).room, room);
  const message = { room, body: "Привет!", nonce: crypto.randomUUID() };
  await call("alice", "send", message);
  await call("alice", "send", message);
  assert.equal(
    (await call("bob", "history", { room, term: "привет" })).messages.length,
    1,
  );
  assert.equal(
    (await call("bob", "history", { room, term: "*" })).messages.length,
    0,
  );
  const snap = await call("bob", "sync", { room });
  assert.equal(snap.messages.length, 1);
  assert.equal(snap.rooms.find((r) => r.id === room).unread, 1);
  assert(!JSON.stringify(snap).includes("account"));
  const mid = snap.messages[0].id;
  assert.equal(
    (await call("bob", "sync", { room, read: mid })).rooms.find(
      (r) => r.id === room,
    ).unread,
    0,
  );
  await call("bob", "edit", { room, mid, body: "no" }, 403);
  await call("bob", "delete", { room, mid }, 403);
  await call("alice", "edit", { room, mid, body: "Здравствуй" });
  await call("bob", "react", { room, mid, emoji: "🔥" });
  await call("bob", "send", {
    room,
    nonce: crypto.randomUUID(),
    reply: mid,
    file: new File(["picture"], "p.png", { type: "image/png" }),
  });
  const msgs = (await call("alice", "sync", { room })).messages;
  assert.equal(msgs[0].react[b.id], "🔥");
  assert.equal(msgs[1].quote, "Здравствуй");
  const key = msgs[1].file;
  assert.equal(await call("alice", "file", { key }), "picture");
  await call("cathy", "file", { key }, 404);
  for (const action of [
    "history",
    "sync",
    "send",
    "react",
    "delete",
    "edit",
    "typing",
    "pin",
  ])
    await call("cathy", action, { ...message, mid }, 403);
  assert.equal((await call("cathy", "sync")).rooms.length, 1);
  const group = (
    await call("alice", "start", {
      group: true,
      title: "Друзья",
      people: [b.id, c.id],
    })
  ).room;
  await call(
    "alice",
    "send",
    { room: group, nonce: crypto.randomUUID(), reply: mid, body: "no" },
    404,
  );
  await call("cathy", "send", {
    room: group,
    nonce: crypto.randomUUID(),
    body: "на связи",
  });
  assert.equal(
    (await call("bob", "history", { room: group })).messages[0].body,
    "на связи",
  );
  await call("bob", "delete", { room, mid: msgs[1].id });
  await call("alice", "file", { key }, 404);
  await call("alice", "delete", { room, mid });
  assert.equal((await call("bob", "history", { room })).messages.length, 0);
});
