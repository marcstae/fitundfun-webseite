import { after } from "next/server";
import { safeEqual } from "@/features/auth/family-access";
import { postVersenden } from "@/features/post/versand";
import { REVALIDATE_SECRET } from "@/lib/pb";

/** Anstoss von PocketBase alle fünf Minuten, solange etwas im Ausgangskorb liegt (pb_hooks/post.pb.js). */
export function POST(req: Request) {
  const schluessel = req.headers.get("x-website-schluessel");
  if (!schluessel || !REVALIDATE_SECRET || !safeEqual(schluessel, REVALIDATE_SECRET)) return new Response(null, { status: 401 });
  after(postVersenden);
  return new Response(null, { status: 202 });
}
