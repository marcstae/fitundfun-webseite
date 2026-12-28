import Link from "next/link";
import { BookUser, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import { Seitenkopf } from "@/components/edit/seitenkopf";
import { Button } from "@/components/ui/button";
import { offenePost } from "@/features/anmeldung/queries";
import { planungLaden } from "@/features/planung/queries";
import { GRUPPEN } from "@/features/rundmail/empfaenger";
import { adressenListe, rundmailsListe } from "@/features/rundmail/queries";
import { formatTag } from "@/lib/datum";

export const metadata = { title: "E-Mails" };

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ lager?: string }> }) {
  const { lager, auswahl } = await planungLaden((await searchParams).lager);
  if (!lager) return <Seitenkopf titel="E-Mails" pfad="/admin/emails" />;
  const [mails, adressen, post] = await Promise.all([rundmailsListe(lager.id), adressenListe(), offenePost("rundmails")]);
  return (
    <div>
      <Seitenkopf titel="E-Mails" pfad="/admin/emails" auswahl={auswahl} aktiv={lager.id}>
        <Button asChild variant="outline" className="bg-white"><Link href="/admin/emails/adressen"><BookUser /> Adressen ({adressen.filter((a) => a.aktiv).length})</Link></Button>
        <Button asChild><Link href={`/admin/emails/neu?lager=${lager.id}`}><Plus /> Neue E-Mail</Link></Button>
      </Seitenkopf>
      {mails.length ? (
        <ul className="mt-7 divide-y divide-ink/[0.07] overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
          {mails.map((m) => {
            const probleme = m.status === "gesendet" ? post.filter((p) => p.bezug === m.id).length : 0;
            return (
              <li key={m.id}>
                <Link href={`/admin/emails/${m.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-accent/5">
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-anywhere font-bold text-ink">{m.betreff}</span>
                    <span className="block text-sm text-muted">{m.status === "entwurf" ? `Entwurf an ${GRUPPEN[m.gruppe]}` : `${formatTag(m.gesendet)}, ${m.anzahl} Empfänger`}</span>
                    {probleme ? <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-red-800"><TriangleAlert className="size-4 shrink-0" aria-hidden /> {probleme} nicht angekommen</span> : null}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-6 rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-8 text-center text-muted">Noch keine E-Mails zum Lager {lager.jahr}.</p>}
    </div>
  );
}
