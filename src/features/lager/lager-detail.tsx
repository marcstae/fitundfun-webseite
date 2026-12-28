import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Images, Lock, MapPin } from "lucide-react";
import { getLinks, getSeite } from "@/features/inhalte/oeffentlich";
import { getDokumenteForLager } from "./inhalte";
import { lagerhausInhalt, mapsUrl } from "@/features/inhalte/inhaltsseiten";
import { getSchneehoehe } from "./schnee";
import { getPistenbericht } from "./pisten";
import { isValidHttpUrl, youtubeId } from "@/lib/url";
import { sanitizeRichText } from "@/lib/sanitize";
import { cn } from "@/lib/utils";
import type { LagerRecord } from "@/lib/pb-types";
import { YoutubeClickToPlay } from "@/components/youtube-click-to-play";
import { FamilyUnlock } from "@/features/familie/family-unlock";
import { DokumentListe } from "@/features/dokumente/dokument-liste";
import { LagerKopf } from "./lager-kopf";
import { Fotogalerie } from "./fotogalerie";

// Links auf geschützte Dokumente (aus Mails), die nach dem Freischalten geöffnet werden.
const WEITER = /^\/api\/download\/dokumente(?:_intern)?\/[a-z0-9]+\/[^/?#]+$/;

export async function LagerDetail({ lager, weiter, fotos, aktion }: {
  lager: LagerRecord;
  /** Steht direkt unter dem Lagerpass, etwa der Knopf zur Anmeldung. */
  aktion?: React.ReactNode;
  weiter?: string;
  fotos?: string;
}) {
  const [documentResult, links, lagerhaus, schnee, pisten] = await Promise.all([
    getDokumenteForLager(lager),
    getLinks().catch(() => []),
    getSeite("lagerhaus").catch(() => null),
    // Schnee nur beim aktuellen Lager, nicht im Archiv.
    lager.status === "archiviert" ? null : getSchneehoehe(),
    getPistenbericht(lager),
  ]);
  const haus = lagerhausInhalt(lagerhaus?.daten);

  const beschreibung = sanitizeRichText(lager.beschreibung || "");
  const aktivitaeten = lager.aktivitaeten || [];
  const fotosUrl = documentResult?.fotoalbum?.url || "";
  const validFotosUrl = !!fotosUrl && isValidHttpUrl(fotosUrl);
  const validVideoUrl = !!lager.youtube_url && isValidHttpUrl(lager.youtube_url);
  const ytId = youtubeId(lager.youtube_url);
  const locked = !documentResult?.accessGranted;
  const archiv = documentResult?.archiv;
  const nurArchiv = archiv?.gesperrt && !documentResult?.hasProtectedPhoto;
  const altLink = lager.quelle_url && isValidHttpUrl(lager.quelle_url) ? lager.quelle_url : "";
  const weiterId = weiter && WEITER.test(weiter) ? weiter.split("/")[4] : "";
  const vonFotos = fotos === "1";
  const zeigeDokumente = lager.status !== "archiviert" || documentResult?.items.length !== 0;
  const zeigeInfos = !!(beschreibung || aktivitaeten.length);
  const zeigeAlbum = locked ? documentResult?.hasProtectedPhoto || archiv?.gesperrt : validFotosUrl;

  return (
    <article className="bg-sand pb-10">
      {lager.status === "entwurf" ? (
        <div className="bg-amber-300 px-4 py-2 text-center text-sm font-bold text-ink">
          Entwurfsvorschau – dieses Lager ist noch nicht öffentlich.
        </div>
      ) : null}

      <LagerKopf lager={lager} haus={{ name: haus.name, url: mapsUrl(haus) }} schnee={schnee} pisten={pisten} />

      {/* Am Desktop zuerst, was zum Lager gehört: Dokumente und Fotos, darunter Infos und Links nebeneinander. */}
      <div className="mx-auto flex max-w-2xl flex-col gap-8 px-3 pt-3 sm:gap-10 sm:px-6 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:gap-x-6 lg:px-8 lg:pt-8">
        {aktion}
        {zeigeDokumente ? (
          <section id="dokumente" aria-labelledby="dokumente-titel" className={cn(ANKER, "lg:col-span-full")}>
            <h2 id="dokumente-titel" className={H2}>Dokumente</h2>
            <DokumentListe jahr={lager.jahr} dokumente={documentResult?.items} locked={locked} weiterId={weiterId} />
          </section>
        ) : null}

        {zeigeInfos ? (
          <section id="infos" aria-labelledby="infos-titel" className={ANKER}>
            <h2 id="infos-titel" className={H2}>Infos</h2>
            <div className="rounded-2xl bg-white p-5 sm:p-6">
              {beschreibung ? (
                <div
                  className="richtext wrap-break-word text-base leading-relaxed text-ink/85"
                  dangerouslySetInnerHTML={{ __html: beschreibung }}
                />
              ) : null}
              {aktivitaeten.length ? (
                <ul
                  aria-label="Aktivitäten"
                  className={`flex flex-wrap gap-1.5 ${beschreibung ? "mt-5 border-t border-ink/[0.07] pt-5" : ""}`}
                >
                  {aktivitaeten.map((aktivitaet) => (
                    <li key={aktivitaet} className="rounded-full bg-sand px-3 py-1.5 text-sm font-semibold text-ink">
                      {aktivitaet}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>
        ) : null}

        {zeigeAlbum || archiv?.bilder.length || validVideoUrl ? (
          <section id="fotos" aria-labelledby="fotos-titel" className={cn(ANKER, aktion ? "lg:col-span-full lg:row-start-3" : "lg:col-span-full lg:row-start-2")}>
            <h2 id="fotos-titel" className={H2}>{(nurArchiv || archiv?.bilder.length) && !validVideoUrl ? "Fotos" : "Fotos & Video"}</h2>
            <div className="space-y-3">
              {zeigeAlbum ? (
                <FamilyUnlock
                  href={validFotosUrl ? fotosUrl : null}
                  locked={locked}
                  autoOpen={vonFotos}
                  nurFreischalten={nurArchiv}
                  className="flex min-h-20 w-full items-center gap-4 rounded-2xl bg-ink px-5 py-4 text-left text-white transition active:bg-navy-950"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-light text-ink">
                    {locked ? <Lock className="size-5" aria-hidden /> : <Images className="size-5" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{nurArchiv ? "Lagerfotos ansehen" : "Fotoalbum"}</span>
                    <span className="block text-sm text-white/70">
                      {locked ? "Mit Lagerpasswort" : "Ansehen und eigene Fotos hochladen"}
                    </span>
                  </span>
                  {!nurArchiv && <ArrowUpRight className="size-5 shrink-0 text-white/60" aria-hidden />}
                </FamilyUnlock>
              ) : null}
              {archiv && archiv.bilder.length > 0 && <Fotogalerie fotos={archiv.bilder} jahr={lager.jahr} />}
              {validVideoUrl ? (
                ytId ? (
                  <YoutubeClickToPlay id={ytId} />
                ) : (
                  <a href={lager.youtube_url} target="_blank" rel="noopener noreferrer" className={LINK_KARTE}>
                    <span className="min-w-0 flex-1 font-bold">Lagervideo ansehen</span>
                    <ArrowUpRight className="size-5 shrink-0 text-muted" aria-hidden />
                  </a>
                )
              ) : null}
            </div>
          </section>
        ) : null}

        {links.length || altLink ? (
          <section id="links" aria-labelledby="links-titel" className={cn(ANKER, !zeigeInfos && "lg:col-span-full")}>
            <h2 id="links-titel" className={H2}>Nützliche Links</h2>
            <ul className={cn("grid gap-2.5 sm:grid-cols-2", zeigeInfos ? "lg:grid-cols-1" : "lg:grid-cols-3")}>
              {altLink ? (
                <li className={cn("sm:col-span-2", zeigeInfos && "lg:col-span-1")}>
                  <a href={altLink} target="_blank" rel="noopener noreferrer" className={LINK_KARTE}>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">Fotos und Berichte</span>
                      <span className="block text-xs text-muted">Alte Lagerseite</span>
                    </span>
                    <ArrowUpRight className="size-5 shrink-0 text-muted" aria-hidden />
                  </a>
                </li>
              ) : null}
              {links.map((link) => (
                <li key={link.id}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer" className={`${LINK_KARTE} h-full`}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold leading-snug">{link.titel}</span>
                      <span className="block truncate text-xs text-muted">{hostname(link.url)}</span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 self-start text-muted" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <nav aria-label="Weiter" className="space-y-2.5 lg:col-span-full">
          <a href={mapsUrl(haus)} target="_blank" rel="noopener noreferrer" className={cn(LINK_KARTE, "lg:hidden")}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sand text-accent">
              <MapPin className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Weg zum Lagerhaus</span>
              <span className="block text-sm text-muted">{haus.name} in Google Maps</span>
            </span>
            <ArrowUpRight className="size-5 shrink-0 text-muted" aria-hidden />
          </a>
          <Link
            href="/lager"
            className="inline-flex min-h-12 items-center gap-2 px-2 text-sm font-bold text-muted hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden /> Alle Lager
          </Link>
        </nav>
      </div>
    </article>
  );
}

function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const ANKER = "scroll-mt-[calc(var(--kopfhoehe)+env(safe-area-inset-top)+1rem)]";
const H2 = "camp-display mb-3 px-1 text-2xl text-ink";
const LINK_KARTE =
  "flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-ink transition hover:bg-white/70 active:bg-ink/5";
