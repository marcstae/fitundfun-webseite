import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { AnmeldeFormular } from "@/features/anmeldung/formular";
import { anmeldefenster, lagerAngaben } from "@/features/anmeldung/annehmen";
import { anmeldungOffen } from "@/features/planung/stand";
import { FAMILY_ACCESS_COOKIE, hasFamilyAccess } from "@/features/auth/family-access";
import { FamilyUnlock } from "@/features/familie/family-unlock";
import { getLagerByJahr } from "@/features/lager/oeffentlich";
import { formatTag, formatZeitraum, zuerichTag } from "@/lib/datum";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ jahr: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: `Anmeldung Lager ${Number((await params).jahr) || ""}`, robots: { index: false } };
}

export default async function AnmeldungPage({ params }: Props) {
  const lager = await getLagerByJahr(Number((await params).jahr) || 0);
  if (!lager || lager.status !== "veroeffentlicht") notFound();
  const zugang = await hasFamilyAccess((await cookies()).get(FAMILY_ACCESS_COOKIE)?.value);
  const fenster = await anmeldefenster(lager).catch(() => null);
  const offen = !!fenster && anmeldungOffen(lager, fenster, zuerichTag());

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-10 pt-4 sm:pt-8">
      <Link href={`/lager/${lager.jahr}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Lager {lager.jahr}
      </Link>
      <h1 className="camp-display text-4xl leading-none text-ink">Anmeldung</h1>
      {lager.datum_von && lager.datum_bis ? <p className="mt-2 text-muted">Lager vom {formatZeitraum(lager.datum_von, lager.datum_bis)}</p> : null}

      {!fenster ? (
        <p className={HINWEIS}>Die Anmeldung ist gerade nicht erreichbar. Bitte lade die Seite in ein paar Minuten neu.</p>
      ) : !offen ? (
        <p className={HINWEIS}>
          {zuerichTag() < fenster.ab && anmeldungOffen(lager, fenster, fenster.ab) ? `Die Anmeldung öffnet am ${formatTag(fenster.ab)}.` : "Die Anmeldung ist geschlossen. Melde dich bitte direkt bei der Lagerleitung."}
        </p>
      ) : zugang ? (
        <AnmeldeFormular lager={{ jahr: lager.jahr, von: lagerAngaben(lager).von, bis: lagerAngaben(lager).bis }} />
      ) : (
        <FamilyUnlock href={null} locked nurFreischalten className="mt-6 flex min-h-20 w-full items-center gap-4 rounded-2xl bg-ink px-5 py-4 text-left text-white">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-light text-ink"><Lock className="size-5" aria-hidden /></span>
          <span><span className="block font-bold">Anmeldung öffnen</span><span className="block text-sm text-white/70">Mit Lagerpasswort</span></span>
        </FamilyUnlock>
      )}
    </div>
  );
}

const HINWEIS = "mt-6 rounded-2xl bg-white p-5 leading-relaxed text-ink";
