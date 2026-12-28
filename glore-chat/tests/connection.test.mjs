import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";
import {
  getKey,
  keyName,
  serverUrl,
  pagesOrigin,
  deviceClient,
  testConnection,
  ConnectionError,
} from "../app/device-client.ts";
import { openGuest, receiveGuest } from "../app/guest-link.ts";

const saved = new Map();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (k) => saved.get(k) ?? null,
    setItem: (k, v) => saved.set(k, v),
  },
});
globalThis.location = new URL(pagesOrigin + "/Clickergames/chat/?to=glorecom");
globalThis.window = new EventTarget();
globalThis.history = { replaceState() {} };
const emit = (data, origin, source) => {
  const event = Object.assign(new Event("message"), { data, origin, source });
  window.dispatchEvent(event);
};
const key = getKey(true);
const api = deviceClient(key);

test("a lost response retries without cookies or a key in the URL", async () => {
  let count = 0;
  location = new URL(serverUrl + "/guest");
  globalThis.fetch = async (url, options) => {
    count++;
    assert.equal(url, "/api/device");
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "origin");
    assert.equal(JSON.parse(options.body).deviceKey, key);
    if (count === 1) throw new TypeError("Failed to fetch");
    return Response.json({ me: { id: "p" } });
  };
  assert.equal((await api("enter", { handle: "friend" })).me.id, "p");
  assert.equal(count, 2);
  location = new URL(pagesOrigin);
});

test("rejects invalid handles and never retries a write without idempotency", async () => {
  let count = 0;
  globalThis.fetch = async () => {
    count++;
    if (count === 1)
      return Response.json({ error: "Ник занят" }, { status: 409 });
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(api("enter"), /Ник занят/);
  await assert.rejects(api("pin"), ConnectionError);
  assert.equal(count, 2);
});

test("when both cross-site calls and frames are blocked the last attempt uses the direct route", async () => {
  let count = 0;
  globalThis.document = {
    createElement: () => ({ remove() {} }),
    body: { appendChild: (n) => queueMicrotask(n.onerror) },
  };
  globalThis.fetch = async () => {
    if (count++ === 0) return new Response("<html>interruption</html>");
    return Response.json({ me: { id: "restored" } });
  };
  assert.equal((await api("sync")).me.id, "restored");
  assert.equal(count, 2);
});

test("a trusted first-party frame recovers login, sync, files and read-only checks", async () => {
  let count = 0,
    relay = 0;
  globalThis.fetch = async () => {
    count++;
    throw new TypeError("Failed to fetch");
  };
  let handle;
  const host = {
    postMessage(data, destination, ports) {
      assert.equal(destination, serverUrl);
      handle({ origin: pagesOrigin, source: parent, ports, data });
    },
  };
  const parent = {
    postMessage(data, origin) {
      assert.equal(origin, pagesOrigin);
      emit(data, serverUrl, host);
    },
  };
  const fakeWindow = {
    addEventListener(type, fn) {
      handle = fn;
    },
  };
  globalThis.document = {
    createElement: () => ({
      contentWindow: host,
      isConnected: true,
      remove() {},
    }),
    body: {
      appendChild(node) {
        assert.equal(node.src, serverUrl + "/connect.html");
        emit("glore-ready-v1", "https://other.invalid", host);
        emit("glore-ready-v1", serverUrl, {});
        runInNewContext(readFileSync("public/connect.js", "utf8"), {
          parent,
          window: fakeWindow,
          location: new URL(serverUrl),
          File,
          FormData,
          AbortController,
          setTimeout,
          clearTimeout,
          fetch: async (url, options) => {
            assert.equal(url, "/api/device");
            assert.equal(options.mode, "same-origin");
            assert.equal(options.credentials, "omit");
            relay++;
            if (options.body instanceof FormData) {
              assert.equal(options.body.get("deviceKey"), key);
              assert.equal(options.body.get("file").name, "pic.jpg");
              return Response.json({ sent: true });
            }
            const fields = JSON.parse(options.body);
            if (fields.action === "media")
              return new Response("jpg", {
                headers: { "Content-Type": "image/jpeg" },
              });
            if (fields.deviceKey !== key) {
              assert.equal(fields.action, "sync");
              return Response.json({ me: null });
            }
            return Response.json({ me: { id: "p" } });
          },
        });
      },
    },
  };
  assert.equal((await api("enter", { handle: "nobody" })).me.id, "p");
  assert.equal((await deviceClient(key)("sync")).me.id, "p");
  assert.equal(
    (
      await api("send", {
        file: new File(["jpg"], "pic.jpg", { type: "image/jpeg" }),
      })
    ).sent,
    true,
  );
  assert.equal(await (await api("media", { id: "f" })).text(), "jpg");
  assert.equal(count, 1);
  assert.equal(await testConnection(true), true);
  assert.equal(getKey(), key);
  await handle({
    origin: "https://other.invalid",
    source: parent,
    ports: [{}],
    data: { type: "glore-device-v1" },
  });
  assert.equal(relay, 5);
});

test("profile handoff requires the exact trusted window, never writes a secret to a link and keeps a different local profile", async () => {
  let sent;
  const popup = {
    postMessage(data, origin) {
      sent = { data, origin };
    },
  };
  let url;
  window.open = (href) => {
    url = new URL(href);
    return popup;
  };
  openGuest("glorecom", "new_user");
  assert.equal(url.searchParams.get("to"), "glorecom");
  assert.ok(!url.href.includes(key));
  const hello = "glore-guest-window-v1";
  emit(hello, "https://other.invalid", popup);
  emit(hello, serverUrl, {});
  assert.equal(sent, undefined);
  emit(hello, serverUrl, popup);
  assert.equal(sent.origin, serverUrl);
  assert.equal(sent.data.key, key);
  location = url;
  saved.clear();
  const opener = {
    postMessage(value, origin) {
      assert.equal(origin, pagesOrigin);
      assert.equal(value, hello);
      emit(
        { ...sent.data, key: "a".repeat(64) },
        "https://other.invalid",
        opener,
      );
      emit(sent.data, pagesOrigin, opener);
    },
  };
  window.opener = opener;
  assert.equal(await receiveGuest(), "new_user");
  assert.equal(getKey(), key);
  saved.set(keyName, "b".repeat(64));
  window.opener = opener;
  await receiveGuest();
  assert.equal(getKey(), "b".repeat(64));
});
