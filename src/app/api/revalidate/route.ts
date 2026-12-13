import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { salzVergessen } from "@/features/statistik/erfassung";
import { safeEqual } from "@/lib/family-access";
import { REVALIDATE_SECRET } from "@/lib/pb";

/** Nur Deploy und PocketBase-Neustart. Cockpit-Schreibvorgänge invalidieren direkt. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));

  const secret: unknown = body?.secret;
  const server =
    typeof secret === "string" && !!secret && !!REVALIDATE_SECRET && safeEqual(secret, REVALIDATE_SECRET);
  if (!server) return NextResponse.json({ error: "nicht autorisiert" }, { status: 401 });

  salzVergessen();
  revalidatePath("/", "layout");

  return NextResponse.json({ ok: true });
}
