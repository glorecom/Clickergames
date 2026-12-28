import { Miniflare } from "miniflare";
import { deviceApi } from "../app/device.ts";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

test("Pages device profiles cannot be claimed by nickname or public ID", async () => {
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
      const statements = readFileSync("drizzle/" + name, "utf8").split(
        "--> statement-breakpoint",
      );
      await db.batch(statements.map((q) => db.prepare(q.trim())));
    }
    const make = () => randomBytes(32).toString("hex");
    const a = make(),
      b = make(),
      c = make();
    const origin = "https://glorecom.github.io";
    const call = async (
      deviceKey,
      action,
      fields = {},
      expected = 200,
      from = origin,
    ) => {
      const obj = { ...fields, deviceKey, action };
      let body = JSON.stringify(obj);
      if (obj.file) {
        body = new FormData();
        for (const [k, v] of Object.entries(obj)) body.append(k, v);
      }
      const req = new Request(
        "https://glore-chat.lyricalrain4.chatgpt.site/api/device",
        {
          method: "POST",
          body,
          headers: { Origin: from, "Sec-Fetch-Site": "cross-site" },
        },
      );
      const result = await deviceApi(req, db, bucket);
      const data = await result.text();
      assert.equal(result.status, expected, action + " " + result.status);
      if (
        ![origin, "https://glore-chat.lyricalrain4.chatgpt.site"].includes(from)
      ) {
        assert.equal(result.headers.get("access-control-allow-origin"), null);
        return;
      }
      assert.equal(result.headers.get("access-control-allow-origin"), from);
      assert(!data.includes(a) && !data.includes(b) && !data.includes(c));
      return action === "media" ? data : JSON.parse(data);
    };
    await call(null, "sync", {}, 401);
    await call(c, "sync", {}, 403, "https://other.invalid");
    await call(c, "enter", {}, 403, "null");
    const fresh = make();
    const first = { name: "Retry", handle: "retry", color: 3 };
    const [opened, parallel] = await Promise.all([
      call(fresh, "enter", first),
      call(
        fresh,
        "enter",
        first,
        200,
        "https://glore-chat.lyricalrain4.chatgpt.site",
      ),
    ]);
    assert.equal(opened.me.id, parallel.me.id);
    const repeated = await call(fresh, "enter", {
      ...first,
      handle: "changed",
      name: "Changed",
    });
    assert.equal(repeated.me.handle, first.handle);
    assert.equal(repeated.me.name, first.name);
    assert.equal((await call(fresh, "sync")).rooms.length, 1);
    await call(make(), "enter", first, 409);
    const p = (
      await call(a, "profile", { name: "Friend", handle: "friend", color: 1 })
    ).me;
    await call(b, "profile", { name: "Guest", handle: "guest", color: 2 });
    await call(
      c,
      "profile",
      { name: "Friend", handle: "friend", color: 1 },
      409,
    );
    await call(c, "profile", { name: "Third", handle: "third", color: 3 });
    assert.equal((await call(a, "sync")).me.id, p.id);
    assert.equal((await call(a, "enter", first)).me.id, p.id);
    assert.equal((await call(a, "sync")).me.handle, "friend");
    assert.equal((await call(b, "find", { term: "@friend" }))[0].id, p.id);
    const { room } = await call(b, "start", { people: [p.id] });
    await call(a, "send", {
      room,
      body: "Привет!",
      nonce: crypto.randomUUID(),
      file: new File(["image"], "p.png", { type: "image/png" }),
    });
    const { messages } = await call(b, "sync", { room });
    assert.equal(messages[0].body, "Привет!");
    assert.equal(await call(b, "media", { id: messages[0].file }), "image");
    await call(c, "media", { id: messages[0].file }, 404);
    await call(c, "sync", { room, account: p.id, user: p.id }, 403);
    await call(p.id, "sync", { room }, 401);
  } finally {
    await mf.dispose();
  }
});
