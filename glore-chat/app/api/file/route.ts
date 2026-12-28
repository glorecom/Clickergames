import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { chatApi } from "../../service";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const user = await getChatGPTUser();
  return chatApi(request, user?.userId || null, env.DB!, env.BUCKET!);
}
