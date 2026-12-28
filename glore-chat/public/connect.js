// Alternate transport for Pages browsers that block cross-origin fetch.
// No cookies, storage, navigation, arbitrary endpoints, or Channel to another origin.
(() => {
  const pages = "https://glorecom.github.io";
  if (
    parent === window ||
    location.origin !== "https://glore-chat.lyricalrain4.chatgpt.site"
  )
    return;
  window.addEventListener("message", async (event) => {
    if (
      event.origin !== pages ||
      event.source !== parent ||
      event.data?.type !== "glore-device-v1" ||
      event.ports.length !== 1
    )
      return;
    const port = event.ports[0];
    const controller = new AbortController();
    port.onmessage = () => controller.abort();
    const timer = setTimeout(() => controller.abort(), 61000);
    try {
      const fields = event.data.fields;
      let body;
      if (fields.file instanceof File) {
        body = new FormData();
        for (const [k, v] of Object.entries(fields))
          if (v != null) body.append(k, v);
      } else body = JSON.stringify(fields);
      const response = await fetch("/api/device", {
        method: "POST",
        body,
        mode: "same-origin",
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "origin",
        signal: controller.signal,
      });
      port.postMessage({
        status: response.status,
        blob: await response.blob(),
      });
    } catch {
      port.postMessage({ failed: true });
    } finally {
      clearTimeout(timer);
      port.close();
    }
  });
  parent.postMessage("glore-ready-v1", pages);
})();
