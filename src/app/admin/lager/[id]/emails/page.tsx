import Link from "next/link";
import { notFound } from "next/navigation";
import { BookUser, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { offenePost } from "@/features/anmeldung/queries";
import { planungLaden } from "@/features/planung/queries";
import { GRUPPEN } from "@/features/rundmail/empfaenger";
import { adressenListe, rundmailsListe } from "@/features/rundmail/queries";
import { formatZeitpunkt } from "@/lib/datum";
import { lagerPfad } from "@/lib/pfade";
import { BEREICHE } from "../../../bereiche";
import { lagerTitel } from "../../../titel";
import { LagerRahmen } from "../rahmen";

export const generateMetadata = lagerTitel(BEREICHE.emails.titel);

export default async function EmailsPage({ params }: { params: Promise<{ id: string }> }) {
  const daten = await planungLaden((await params).id);
  if (!daten) notFound();
  const { lager } = daten;
  const [mails, adressen] = await Promise.all([rundmailsListe(lager.id), adressenListe()]);
  const post = await offenePost("rundmails", mails);
  return (
    <LagerRahmen id={lager.id} bereich="emails">
      <div className="flex flex-wrap gap-2">
        <Button asChild><Link href={lagerPfad(lager.id, "emails", "neu")}><Plus /> Neue E-Mail</Link></Button>
        <Button asChild variant="outline" className="bg-white"><Link href="/admin/adressen"><BookUser /> Adressbuch ({adressen.filter((a) => a.aktiv).length})</Link></Button>
      </div>
      {mails.length ? (
        <ul className="mt-5 divide-y divide-ink/[0.07] overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
          {mails.map((m) => {
            const probleme = post.filter((p) => p.bezug === m.id).length;
            return (
              <li key={m.id}>
                <Link href={lagerPfad(lager.id, "emails", m.id)} className="flex items-center gap-4 px-5 py-4 transition hover:bg-accent/5">
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-anywhere font-bold text-ink">{m.betreff}</span>
                    <span className="block text-sm text-muted">{m.status === "entwurf" ? `Entwurf an ${GRUPPEN[m.gruppe]}` : `${formatZeitpunkt(m.gesendet)}, ${m.anzahl} Empfänger`}</span>
                    {probleme ? <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-red-800"><TriangleAlert className="size-4 shrink-0" aria-hidden /> {probleme} nicht angekommen</span> : null}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-6 rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-8 text-center text-muted">Noch nichts verschickt. Hier schreibst du allen Familien auf einmal: die Einladung, eine Erinnerung oder die letzten Infos vor der Anreise.</p>}
    </LagerRahmen>
  );
}
