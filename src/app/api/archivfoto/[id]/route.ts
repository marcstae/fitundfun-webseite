import type { NextRequest } from "next/server";
import { FAMILY_ACCESS_COOKIE, hasFamilyAccess, mitFamilienkonto } from "@/features/auth/family-access";
import { pbRequest } from "@/lib/pb";
import type PocketBase from "pocketbase";

// Weder PocketBase-Dateitoken noch ein öffentlicher Bildcache gehören vor das Lagerpasswort.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Robots-Tag": "noindex",
  });
  const fehlt = () => new Response(null, { status: 404, headers });
  if (!/^[a-z0-9]{15}$/.test(id)) return fehlt();

  const laden = async (pb: PocketBase) => {
    const foto = await pb.collection("archivfotos").getOne(id);
    const url = pb.files.getURL(foto, foto.bild, {
      token: await pb.files.getToken(),
      thumb: req.nextUrl.searchParams.has("klein") ? "320x240" : "",
    });
    const bild = await fetch(url, { cache: "no-store" });
    const typ = bild.headers.get("content-type") || "";
    if (!bild.ok || !bild.body || !/^image\/(jpeg|png|webp)$/i.test(typ)) return fehlt();
    headers.set("Content-Type", typ);
    return new Response(bild.body, { headers });
  };

  try {
    if (await hasFamilyAccess(req.cookies.get(FAMILY_ACCESS_COOKIE)?.value)) {
      return await mitFamilienkonto(laden);
    }
    const pb = pbRequest(req.headers.get("cookie") || "");
    return pb.authStore.isValid ? await laden(pb) : fehlt();
  } catch (error) {
    if ([401, 403, 404].includes((error as { status: number }).status)) return fehlt();
    return new Response(null, { status: 503, headers });
  }
}
