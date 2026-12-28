import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getNeustesFotoalbum } from "@/features/lager/oeffentlich";
import { FAMILY_ACCESS_COOKIE, hasFamilyAccess } from "@/features/auth/family-access";
import { AlbumFreischalten } from "@/features/familie/family-unlock";
import { isValidHttpUrl } from "@/lib/url";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fotos & Videos" };

export default async function FotosPage() {
  const cookieStore = await cookies();
  const album = await getNeustesFotoalbum(
    cookieStore.toString(),
    await hasFamilyAccess(cookieStore.get(FAMILY_ACCESS_COOKIE)?.value)
  );
  const albumUrl = album.fotoalbum?.url || "";

  if (isValidHttpUrl(albumUrl)) redirect(albumUrl);
  if (album.fotoalbum && album.jahr) redirect(`/lager/${album.jahr}`);
  if (!album.hasFotoalbum || !album.jahr) redirect("/lager");

  // Nach dem Setzen des Cookies rendert Next diese Seite neu und leitet oben direkt zum Album.
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <section className="rounded-3xl bg-white p-6 text-ink sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-muted">Brigels · Lager {album.jahr}</p>
        <h1 className="camp-display mt-2 text-4xl">Fotos &amp; Videos</h1>
        <p className="mb-5 mt-3 text-muted">
          Mit dem Lagerpasswort öffnet ihr das Album. Den Zugang speichern wir auf diesem Gerät.
        </p>
        <AlbumFreischalten />
      </section>
    </div>
  );
}
