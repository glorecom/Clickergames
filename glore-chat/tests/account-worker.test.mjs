import { Miniflare } from "miniflare";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { build } from "esbuild";

test("isolated Worker accepts Pages and hosted login without cookies", async (t) => {
  const result = await build({
    stdin: {
      contents:
        'import {deviceApi} from "./app/device.ts";export default { fetch(request,env){return deviceApi(request,env.DB,env.MEDIA)} }',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    platform: "neutral",
    external: ["node:*"],
    write: false,
  });
  const mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-05-15",
    compatibilityFlags: ["nodejs_compat"],
    script: result.outputFiles[0].text,
    d1Databases: ["DB"],
    r2Buckets: ["MEDIA"],
  });
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("DB");
  for (const name of readdirSync("drizzle")
    .filter((x) => x.endsWith(".sql"))
    .sort()) {
    const statements = readFileSync("drizzle/" + name, "utf8").split(
      "--> statement-breakpoint",
    );
    await db.batch(statements.map((q) => db.prepare(q.trim())));
  }
  const guest = "https://glore-chat.lyricalrain4.chatgpt.site";
  const pages = "https://glorecom.github.io";
  const call = async (action, body, origin = pages) => {
    const res = await mf.dispatchFetch(guest + "/api/device", {
      method: "POST",
      headers: { origin, "content-type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ action, ...body }),
    });
    assert.equal(res.status, 200, action);
    assert.equal(res.headers.get("access-control-allow-origin"), origin);
    return res.json();
  };
  const handle = "mobile";
  const password = randomBytes(20).toString("hex");
  const a = await call("register", { handle, password });
  const b = await call("login", { handle, password }, guest);
  assert.notEqual(a.session, b.session);
  const c = await call("sync", a);
  const d = await call("sync", b, guest);
  assert.equal(c.me.handle, handle);
  assert.equal(c.me.id, d.me.id);
});
