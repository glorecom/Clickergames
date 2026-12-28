import Messenger from "./messenger";
import {
  getChatGPTUser,
  chatGPTSignInPath,
  chatGPTSignOutPath,
} from "./chatgpt-auth";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ to?: string }>;
}) {
  const user = await getChatGPTUser();
  const to = (await searchParams)?.to || "";
  const target = /^[a-z0-9_]{3,24}$/.test(to) ? to : "";
  return (
    <Messenger
      signed={!!user}
      target={target}
      login={chatGPTSignInPath(target ? "/?to=" + target : "/")}
      logout={chatGPTSignOutPath()}
    />
  );
}
