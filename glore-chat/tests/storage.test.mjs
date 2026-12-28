import { Miniflare } from "miniflare";
import { chatApi } from "../app/service.ts";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

test("D1 and R2 — full exchange with three accounts", async () => {
  const mf = new Miniflare({
    modules: true,
    script: "export default {}",
    d1Databases: ["DB"],
    r2Buckets: ["BUCKET"],
  });
  try {
    const db = await mf.getD1Database("DB"),
      bucket = await mf.getR2Bucket("BUCKET");
    for (const name of readdirSync("drizzle")
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      const sql = readFileSync("drizzle/" + name, "utf8");
      await db.batch(
        sql.split("--> statement-breakpoint").map((q) => db.prepare(q.trim())),
      );
    }
    const call = async (user, action, fields = {}, expected = 200) => {
      const data = { action, ...fields };
      const form = new FormData();
      if (fields.file)
        for (const [k, v] of Object.entries(data)) form.append(k, v);
      const req = new Request("https://example.test/api/chat", {
        method: "POST",
        headers: { "X-Glore": "chat", "Sec-Fetch-Site": "same-origin" },
        body: fields.file ? form : JSON.stringify(data),
      });
      const res = await chatApi(req, user, db, bucket);
      const parsed = await res.json();
      assert.equal(
        res.status,
        expected,
        action + " " + JSON.stringify(parsed).slice(0, 100),
      );
      return parsed;
    };
    for (const handle of ["alice", "boss", "charlie"])
      await call(handle, "profile", { handle, color: 1, name: handle });
    const [friend] = await call("alice", "find", { term: "bo" });
    const { room } = await call("alice", "start", { people: [friend.id] });
    await call("alice", "send", {
      room,
      body: "Привет",
      nonce: crypto.randomUUID(),
      file: new File(["hello"], "sample.png", { type: "image/png" }),
    });
    const { messages } = await call("boss", "sync", { room });
    assert.equal(messages[0].body, "Привет");
    const file = new Request(
      "https://example.test/api/file?id=" + messages[0].file,
    );
    assert.equal(
      await (await chatApi(file, "boss", db, bucket)).text(),
      "hello",
    );
    const bytes = await chatApi(
      new Request(file.url, { headers: { Range: "bytes=0-1" } }),
      "boss",
      db,
      bucket,
    );
    assert.equal(bytes.status, 206);
    assert.equal(bytes.headers.get("Content-Range"), "bytes 0-1/5");
    assert.equal(await bytes.text(), "he");
    assert.equal((await chatApi(file, "charlie", db, bucket)).status, 404);
    await call("charlie", "sync", { room }, 403);
    await call("boss", "send", {
      room,
      body: "Ответ",
      reply: messages[0].id,
      nonce: crypto.randomUUID(),
    });
    const found = await call("alice", "history", { room, term: "ответ" });
    assert.equal(found.messages[0].quote, "Привет");
  } finally {
    await mf.dispose();
  }
});
