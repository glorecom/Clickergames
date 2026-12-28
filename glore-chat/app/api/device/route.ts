import { env } from "cloudflare:workers";
import { deviceApi } from "../../device";
export async function POST(request: Request) {
  return deviceApi(request, env.DB!, env.BUCKET!);
}
export async function OPTIONS(request: Request) {
  return deviceApi(request, env.DB!, env.BUCKET!);
}
