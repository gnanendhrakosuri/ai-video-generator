import { clearSessionCookie } from "@/lib/auth";
import { okJson } from "@/lib/api-response";

export async function POST() {
  await clearSessionCookie();
  return okJson({ loggedOut: true }, 200);
}
