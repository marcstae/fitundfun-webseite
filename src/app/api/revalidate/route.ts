import { jsonLesen } from "@/lib/anfrage";
import { websiteErneuern } from "@/lib/cache";
import { NextResponse } from "next/server";
import { salzVergessen } from "@/features/statistik/erfassung";
import { safeEqual } from "@/features/auth/family-access";
import { REVALIDATE_SECRET } from "@/lib/pb";

/** Nur Deploy und PocketBase-Neustart. Cockpit-Schreibvorgänge invalidieren direkt. */
export async function POST(req: Request) {
  const secret = ((await jsonLesen(req, 2048)) as { secret?: unknown } | null | undefined)?.secret;
  const server =
    typeof secret === "string" && !!secret && !!REVALIDATE_SECRET && safeEqual(secret, REVALIDATE_SECRET);
  if (!server) return NextResponse.json({ error: "nicht autorisiert" }, { status: 401 });

  salzVergessen();
  websiteErneuern();

  return NextResponse.json({ ok: true });
}
