import { cache } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getLagerByJahr } from "@/features/lager/oeffentlich";
import { richTextToPlainText } from "@/lib/sanitize";
import { LagerDetail } from "@/features/lager/lager-detail";
import { anmeldefenster } from "@/features/anmeldung/annehmen";
import { anmeldungOffen } from "@/features/planung/stand";
import { zuerichTag } from "@/lib/datum";
import { AnmeldeKnopf } from "@/features/anmeldung/anmelde-knopf";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ jahr: string }>;
  searchParams: Promise<{ fotos?: string; vorschau?: string; weiter?: string }>;
};

// Browser-Tab und Seite teilen sich nur innerhalb dieser Anfrage dieselbe Sicht auf den Entwurf.
const ladeLager = cache(async (jahr: number, vorschau: boolean) => {
  if (!jahr) notFound();
  const lager = await getLagerByJahr(jahr, vorschau ? (await cookies()).toString() : "");
  if (!lager || (lager.status === "entwurf" && !vorschau)) notFound();
  return lager;
});

export async function generateMetadata({ params, searchParams }: Props) {
  const lager = await ladeLager(Number((await params).jahr), (await searchParams).vorschau === "1");
  const title = lager.titel || `Lager ${lager.jahr}`;
  if (lager.status === "entwurf") return { title, robots: { index: false } };
  return {
    title,
    description: richTextToPlainText(lager.beschreibung || "").slice(0, 160) ||
      `Informationen und Dokumente zum fit&fun Lager ${lager.jahr} in Brigels.`,
  };
}

export default async function LagerPage({ params, searchParams }: Props) {
  const search = await searchParams;
  const lager = await ladeLager(Number((await params).jahr), search.vorschau === "1");

  // Ohne Antwort fehlt nur der Knopf, nicht die Seite.
  const fenster = lager.status === "veroeffentlicht" ? await anmeldefenster(lager).catch(() => null) : null;

  return (
    <LagerDetail
      lager={lager}
      aktion={fenster && anmeldungOffen(lager, fenster, zuerichTag()) ? <AnmeldeKnopf jahr={lager.jahr} bis={fenster.bis} /> : null}
      weiter={search.weiter}
      fotos={search.fotos}
    />
  );
}
