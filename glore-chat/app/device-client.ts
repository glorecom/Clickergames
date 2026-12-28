export const serverUrl = "https://glore-chat.lyricalrain4.chatgpt.site";
export const pagesUrl = "https://glorecom.github.io/Clickergames/chat/";
export const sessionName = "glore-chat:session:v1";
export class SessionExpired extends Error {}
export function getSession() {
  const s = localStorage.getItem(sessionName);
  return s && devicePattern.test(s) ? s : "";
}
export function storeSession(value: unknown) {
  if (typeof value !== "string" || !devicePattern.test(value))
    throw new Error("Не удалось открыть сеанс.");
  try {
    localStorage.setItem(sessionName, value);
    if (getSession() !== value) throw new Error();
  } catch {
    throw new Error("Для входа разрешите сайту сохранять данные в браузере.");
  }
  return value;
}
export const keyName = "glore-chat:browser:v1";
const devicePattern = /^[0-9a-f]{64}$/;
export function getKey(create = false) {
  try {
    let saved = localStorage.getItem(keyName);
    if (!saved && create) {
      saved = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");
      localStorage.setItem(keyName, saved);
      if (localStorage.getItem(keyName) !== saved) throw new Error();
    }
    if (saved && !devicePattern.test(saved)) throw new Error();
    return saved;
  } catch {
    throw new Error("Для входа разрешите сайту сохранять данные в браузере.");
  }
}

export const pagesOrigin = new URL(pagesUrl).origin;
export const onPages = () => location.origin === pagesOrigin;
export class ConnectionError extends Error {
  constructor(timeout = false) {
    super(
      navigator.onLine === false
        ? "Устройство не в сети. Подключитесь к интернету и повторите вход."
        : timeout
          ? "Сервер не ответил вовремя. Попробуйте ещё раз или смените сеть."
          : "Браузер не смог подключиться к чату. Откройте ссылку в Safari или Chrome либо смените сеть.",
    );
  }
}

type Fields = Record<string, unknown>;

// The alternate route is a fixed first-party POST inside the chat host.
// The device key never appears in navigation, history, a referrer or a URL.
let frame: HTMLIFrameElement | undefined;
let opening: Promise<HTMLIFrameElement> | undefined;
function connect() {
  if (frame?.isConnected) return Promise.resolve(frame);
  if (opening) return opening;
  opening = new Promise<HTMLIFrameElement>((resolve, reject) => {
    const node = document.createElement("iframe");
    node.hidden = true;
    node.title = "Подключение к чату";
    node.referrerPolicy = "no-referrer";
    node.src = serverUrl + "/connect.html";
    const cleanup = () => {
      clearTimeout(timer);
      window.removeEventListener("message", ready);
      node.onerror = null;
    };
    const fail = () => {
      cleanup();
      node.remove();
      reject(new ConnectionError());
    };
    const ready = (event: MessageEvent) => {
      if (
        event.origin !== serverUrl ||
        !node.contentWindow ||
        event.source !== node.contentWindow ||
        event.data !== "glore-ready-v1"
      )
        return;
      cleanup();
      frame = node;
      resolve(node);
    };
    const timer = setTimeout(fail, 4000);
    node.onerror = fail;
    window.addEventListener("message", ready);
    document.body.appendChild(node);
  }).finally(() => {
    opening = undefined;
  });
  return opening;
}

async function throughFrame(fields: Fields, signal: AbortSignal) {
  const node = await connect();
  const host = node.contentWindow;
  if (!host || signal.aborted) throw new ConnectionError();
  return new Promise<Response>((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const close = () => {
      signal.removeEventListener("abort", cancel);
      port1.close();
    };
    const fail = () => {
      close();
      if (frame === node) {
        frame = undefined;
        node.remove();
      }
      reject(new ConnectionError());
    };
    const cancel = () => {
      port1.postMessage("abort");
      fail();
    };
    signal.addEventListener("abort", cancel, { once: true });
    port1.onmessageerror = fail;
    port1.onmessage = ({ data }) => {
      if (
        !(data?.blob instanceof Blob) ||
        !Number.isInteger(data.status) ||
        data.status < 200 ||
        data.status > 599
      )
        return fail();
      close();
      resolve(
        new Response([204, 205, 304].includes(data.status) ? null : data.blob, {
          status: data.status,
        }),
      );
    };
    try {
      host.postMessage({ type: "glore-device-v1", fields }, serverUrl, [port2]);
    } catch {
      fail();
    }
  });
}

function direct(fields: Fields, signal: AbortSignal) {
  let body: FormData | string;
  if (fields.file) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields))
      if (v != null) form.append(k, v as File | string);
    body = form;
  } else body = JSON.stringify(fields);
  return fetch((onPages() ? serverUrl : "") + "/api/device", {
    method: "POST",
    body,
    credentials: "omit",
    mode: "cors",
    referrerPolicy: "origin",
    redirect: "error",
    cache: "no-store",
    signal,
  });
}

async function request(fields: Fields, alternate: boolean, timeout: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await (alternate ? throughFrame : direct)(
      fields,
      controller.signal,
    );
    if (response.status >= 500 || response.status === 408)
      throw new ConnectionError();
    if (fields.action === "media" && response.ok) {
      const blob = await response.blob();
      if (!/^(image|audio)\//.test(blob.type))
        throw new Error("Нет доступа к вложению");
      return blob;
    }
    const result: any = await response.json();
    if (!result || typeof result !== "object") throw new ConnectionError();
    if (response.status === 401 && fields.session)
      throw new SessionExpired("Сеанс завершён. Войдите снова.");
    if (!response.ok || result.error)
      throw new Error(result.error || "Ошибка сервера");
    if (
      (fields.action === "enter" && !result.me?.id) ||
      (fields.action === "sync" && !("me" in result))
    )
      throw new ConnectionError();
    return result;
  } catch (e) {
    if (
      controller.signal.aborted ||
      e instanceof TypeError ||
      e instanceof SyntaxError ||
      (e instanceof DOMException && e.name === "NetworkError")
    )
      throw new ConnectionError(controller.signal.aborted);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// Prefer the working transport on the next sync, including after Quick mounts Messenger.
let useFrame = false;
const safeRetry = new Set([
  "enter",
  "sync",
  "find",
  "history",
  "media",
  "login",
  "register",
  "signout",
]);
export function deviceClient(
  key: string,
  signedIn = false,
  expired?: () => void,
) {
  return async (action: string, data: any = {}) => {
    const auth = action === "register" || action === "login";
    const fields = {
      ...data,
      action,
      ...(auth ? {} : signedIn ? { session: key } : { deviceKey: key }),
    };
    const timeout = action === "send" || action === "media" ? 60000 : 8500;
    let alternate = onPages() && useFrame;
    for (let attempt = 0; ; attempt++) {
      if (!auth && (signedIn ? getSession() : getKey()) !== key)
        throw new Error("Данные браузера изменились. Обновите страницу.");
      try {
        const result = await request(fields, alternate, timeout);
        useFrame = alternate;
        return result;
      } catch (e) {
        if (e instanceof SessionExpired && signedIn && getSession() === key) {
          localStorage.removeItem(sessionName);
          expired?.();
        }
        if (
          !(e instanceof ConnectionError) ||
          !safeRetry.has(action) ||
          navigator.onLine === false ||
          attempt === 2
        )
          throw e;
        if (attempt === 0 && onPages()) {
          alternate = !alternate;
        } else {
          if (!onPages() && attempt === 1) throw e;
          alternate = false;
          await new Promise((resolve) => setTimeout(resolve, 450));
        }
      }
    }
  };
}

// Read-only checks use an ephemeral key and never claim a name or load a real account.
export async function testConnection(alternate: boolean) {
  if (alternate && !onPages()) return false;
  const deviceKey = Array.from(
    crypto.getRandomValues(new Uint8Array(32)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  try {
    const result = await request(
      { deviceKey, action: "sync" },
      alternate,
      8500,
    );
    return result.me === null;
  } catch {
    return false;
  }
}
