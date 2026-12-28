import { chatApi } from "./service.ts";
import { limit } from "./types.ts";

const github = "https://glorecom.github.io";
const hosted = "https://glore-chat.lyricalrain4.chatgpt.site";
const bytes = new TextEncoder();

// A separate device capability for the public Pages client. No ambient cookies,
// account IDs, or ChatGPT identity headers are accepted by this endpoint.
export async function deviceApi(
  req: Request,
  db: D1Database,
  bucket: R2Bucket,
) {
  const origin = req.headers.get("Origin");
  const isLocal =
    origin === new URL(req.url).origin &&
    /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin || "");
  if (!origin || (origin !== github && origin !== hosted && !isLocal))
    return new Response(null, { status: 403 });
  const cors = {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "3600",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  const problem = (error: string, status: number) =>
    Response.json({ error }, { status, headers: cors });
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return problem("Метод недоступен", 405);
  const max = limit + 65536;
  if (Number(req.headers.get("Content-Length")) > max)
    return problem("Слишком большой файл", 413);
  const type = req.headers.get("content-type") || "";
  let fields: Record<string, unknown>;
  try {
    if (type.startsWith("multipart/form-data;"))
      fields = Object.fromEntries(await req.formData());
    else if (type.startsWith("text/plain")) fields = await req.json();
    else return problem("Неверный тип запроса", 415);
    if (!fields || typeof fields !== "object" || Array.isArray(fields))
      throw new Error();
  } catch {
    return problem("Не удалось прочитать данные", 400);
  }
  const key = fields.deviceKey;
  if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key))
    return problem("Нет доступа к профилю в этом браузере", 401);
  delete fields.deviceKey;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    bytes.encode("glore-device-v1/" + key),
  );
  const account =
    "glore-device:" +
    Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
  let result: Response;
  if (fields.action === "media") {
    const url = new URL(req.url);
    url.search = "";
    url.searchParams.set("id", typeof fields.id === "string" ? fields.id : "");
    result = await chatApi(new Request(url), account, db, bucket);
  } else {
    result = await chatApi(req, account, db, bucket, fields);
  }
  const headers = new Headers(result.headers);
  for (const [k, v] of Object.entries(cors)) headers.set(k, v);
  return new Response(result.body, { headers, status: result.status });
}
