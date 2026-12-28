export const serverUrl = "https://glore-chat.lyricalrain4.chatgpt.site";
export const pagesUrl = "https://glorecom.github.io/Clickergames/chat/";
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

export function deviceClient(key: string) {
  return async (action: string, data: any = {}) => {
    if (getKey() !== key)
      throw new Error("Данные браузера изменились. Обновите страницу.");
    const fields = { ...data, action, deviceKey: key };
    let body: FormData | string;
    if (data.file) {
      const form = new FormData();
      for (const [k, v] of Object.entries(fields))
        if (v != null) form.append(k, v as File | string);
      body = form;
    } else body = JSON.stringify(fields);
    const target = location.hostname === "glorecom.github.io" ? serverUrl : "";
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      action === "send" || action === "media" ? 60000 : 15000,
    );
    try {
      const response = await fetch(target + "/api/device", {
        method: "POST",
        body,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal: controller.signal,
        cache: "no-store",
      });
      if (action === "media" && response.ok) {
        const blob = await response.blob();
        if (!/^(image|audio)\//.test(blob.type))
          throw new Error("Нет доступа к вложению");
        return blob;
      }
      const result: any = await response
        .json()
        .catch(() => ({ error: "Нет связи с сервером" }));
      if (!response.ok || result.error)
        throw new Error(result.error || "Ошибка сервера");
      return result;
    } catch (error) {
      if (error instanceof TypeError || controller.signal.aborted)
        throw new Error(
          "Нет связи с сервером. Проверьте интернет и повторите попытку.",
        );
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
}
