import {
  getKey,
  keyName,
  onPages,
  pagesOrigin,
  serverUrl,
} from "./device-client.ts";

const hello = "glore-guest-window-v1";
const handlePattern = /^[a-z0-9_]{3,24}$/;
export function guestUrl(to: string, nick: string) {
  const url = new URL("/guest", serverUrl);
  if (handlePattern.test(to)) url.searchParams.set("to", to);
  if (handlePattern.test(nick)) url.hash = "nick=" + nick;
  return url.href;
}

// A deliberate click can open the same profile when frames are disabled.
// A link alone can only prefill a nickname. Never put a login key into the URL.
export function openGuest(to: string, nick: string) {
  if (!onPages()) return;
  const url = new URL(guestUrl(to, nick));
  const key = getKey();
  if (!key) {
    location.assign(url.href);
    return;
  }
  url.hash = new URLSearchParams({
    ...Object.fromEntries(new URLSearchParams(url.hash.slice(1))),
    link: "1",
  }).toString();
  const popup = window.open(url.href, "_blank");
  if (!popup) {
    location.assign(guestUrl(to, nick));
    return;
  }
  const done = () => {
    window.removeEventListener("message", send);
    clearTimeout(timer);
  };
  const send = (event: MessageEvent) => {
    if (
      event.origin !== serverUrl ||
      event.source !== popup ||
      event.data !== hello
    )
      return;
    done();
    if (getKey() === key) popup.postMessage({ type: hello, key }, serverUrl);
  };
  const timer = setTimeout(done, 20000);
  window.addEventListener("message", send);
}

export async function receiveGuest() {
  if (location.origin !== serverUrl) return "";
  const args = new URLSearchParams(location.hash.slice(1));
  const nick = args.get("nick") || "";
  const source: Window | null = window.opener;
  if (args.get("link") === "1" && source && !getKey()) {
    const key = await new Promise<string>((resolve) => {
      const done = (value: string) => {
        clearTimeout(timer);
        window.removeEventListener("message", receive);
        resolve(value);
      };
      const receive = (event: MessageEvent) => {
        if (
          event.origin === pagesOrigin &&
          event.source === source &&
          event.data?.type === hello &&
          typeof event.data.key === "string" &&
          /^[a-f0-9]{64}$/.test(event.data.key)
        )
          done(event.data.key);
      };
      const timer = setTimeout(() => done(""), 3000);
      window.addEventListener("message", receive);
      source.postMessage(hello, pagesOrigin);
    });
    if (key && !getKey()) localStorage.setItem(keyName, key);
  }
  if (args.has("link") || args.has("nick")) {
    window.opener = null;
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
  }
  return handlePattern.test(nick) ? nick : "";
}
