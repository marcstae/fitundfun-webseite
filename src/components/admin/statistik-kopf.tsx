import Link from "next/link";
import type PocketBase from "pocketbase";
import { ChevronRight, Info } from "lucide-react";
import { gruende, hinweisListe, personTitel, ratenText, wochenText, type Hinweis, type PasswortTag, type Person, type Woche } from "@/lib/statistik";
import { cn } from "@/lib/utils";

/** Kopf der Statistik: Titel und die Unterseiten «Übersicht», «Besucher» und «Hinweise» (mit der Zahl der offenen). */
export function StatistikKopf({ aktiv, offen }: { aktiv: "uebersicht" | "besucher" | "hinweise"; offen: number }) {
  const seiten = [
    { key: "uebersicht", href: "/admin/statistik", label: "Übersicht" },
    { key: "besucher", href: "/admin/statistik/besucher", label: "Besucher" },
    { key: "hinweise", href: "/admin/statistik/hinweise", label: "Hinweise" },
  ];
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Auswertung</p>
      <h1 className="camp-display mt-2 text-4xl text-ink sm:text-5xl">Statistik</h1>
      <nav aria-label="Statistik-Bereiche" className="mt-5 flex gap-1 border-b border-ink/10">
        {seiten.map((s) => (
          <Link
            key={s.key}
            href={s.href}
            aria-current={aktiv === s.key ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex h-11 items-center gap-2 border-b-2 px-4 text-sm font-bold transition",
              aktiv === s.key ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
            )}
          >
            {s.label}
            {s.key === "hinweise" && offen ? (
              <span className="rounded-full bg-ink px-2 py-0.5 text-xs text-white">
                {offen}
                <span className="sr-only"> neu</span>
              </span>
            ) : null}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** Kurz, was ein Hinweis meldet (Zeile oben in der Übersicht). */
export const hinweisKurz = (h: Hinweis) =>
  h.art === "person" ? `${gruende(h.person)[0]?.titel ?? h.gruende[0]} (${personTitel(h.person)})` : h.art === "woche" ? wochenText(h.woche, h.ueblich).titel : ratenText(h.tag).titel;

/** Eine Zeile oben in der Übersicht, nur wenn es neue Hinweise gibt; führt zur Unterseite. */
export function HinweisZeile({ offen }: { offen: Hinweis[] }) {
  if (!offen.length) return null;
  return (
    <Link
      href="/admin/statistik/hinweise"
      className="mt-4 flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-ink/10 transition hover:bg-ink/[0.03]"
    >
      <Info className="size-4 shrink-0 text-accent" aria-hidden />
      <span className="min-w-0 flex-1">
        <strong className="text-ink">{offen.length === 1 ? "1 neuer Hinweis" : `${offen.length} neue Hinweise`}</strong>
        <span className="text-muted">
          {" · "}
          {hinweisKurz(offen[0])}
          {offen.length > 1 ? " und weitere" : ""}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

type GesehenRecord = { id: string; schluessel: string; stand: string; updated: string; expand?: { von?: { name?: string; email?: string } } };
/** gekuerzt, dokumentGekuerzt: Die Liste hat die Obergrenze des Hooks erreicht (MAX_PERSONEN in statistik.js). */
export type HinweisDaten = {
  personen: Person[];
  gekuerzt: boolean;
  wochen: Woche[];
  dokument: Person[] | null;
  dokumentGekuerzt: boolean;
  passwortTage: PasswortTag[];
  tage30: { tag: string; besucher: number; alt: number }[];
};

/** Hinweise aus PocketBase (statistik.js, hinweisDaten) und was davon schon gesehen ist; null, wenn nicht lesbar. */
export async function ladeHinweise(pb: PocketBase, dokument = "") {
  const [daten, gesehen] = await Promise.all([
    pb.send<HinweisDaten>("/api/statistik/hinweise", { query: dokument ? { dokument } : {} }).catch((e) => {
      console.error("fitundfun: Hinweise nicht lesbar", e);
      return null;
    }),
    pb.collection("statistik_gesehen").getFullList<GesehenRecord>({ expand: "von" }).catch(() => [] as GesehenRecord[]),
  ]);
  if (!daten) return null;
  const wer = (g: GesehenRecord) => g.expand?.von?.name || g.expand?.von?.email || "";
  const liste = gesehen.map((g) => ({ id: g.id, schluessel: g.schluessel, stand: g.stand, updated: g.updated, wer: wer(g) }));
  return { ...daten, ...hinweisListe(daten.personen, daten.wochen, liste, undefined, daten.passwortTage) };
}
