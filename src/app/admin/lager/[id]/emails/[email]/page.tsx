import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { lagerAngaben } from "@/features/anmeldung/annehmen";
import { Nachladen, PostStatus } from "@/features/anmeldung/post-status";
import { requireEditor } from "@/features/auth/admin-auth";
import { anmeldungOffen } from "@/features/planung/stand";
import { betreffZeile } from "@/features/post/mail";
import { rundmailLaden, verschicktesHtml } from "@/features/rundmail/queries";
import { KopierenKnopf, RundmailEditor, Vorschau } from "@/features/rundmail/rundmail-editor";
import { rundmailInhalt } from "@/features/rundmail/rundmail";
import { formatZeitpunkt, zuerichTag } from "@/lib/datum";
import { lagerPfad, schrittPfad } from "@/lib/pfade";
import { siteUrl } from "@/lib/site";
import { BEREICHE } from "../../../../bereiche";
import { lagerTitel } from "../../../../titel";

export const generateMetadata = lagerTitel("E-Mail");

export default async function EmailPage({ params }: { params: Promise<{ id: string; email: string }> }) {
  const { id, email: mail } = await params;
  const daten = await rundmailLaden(mail === "neu" ? null : mail, id);
  if (daten?.lager.id !== id) notFound();
  const { rundmail: r, lager, planung, dokumente, adressen, angemeldete, post, heute } = daten;
  const { email } = await requireEditor();
  const hin = !r || r.status === "entwurf";
  const eigene = r ? post.filter((m) => m.betreff === betreffZeile(r.betreff)) : [];
  const probleme = eigene.filter((m) => m.status === "fehler" || m.status === "unklar");
  const offen = eigene.filter((m) => m.status === "wartend" || m.status === "sendet").length;
  return (
    <div className="pb-4">
      <Link href={lagerPfad(id, "emails")} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {BEREICHE.emails.titel}, Lager {lager.jahr}</Link>
      <h1 className="camp-display mt-2 wrap-anywhere text-3xl text-ink sm:text-5xl">{r?.betreff || "Neue E-Mail"}</h1>
      {!lager.datum_von || !lager.datum_bis ? (
        <p className="mt-6 rounded-2xl bg-white p-5">Das Lager {lager.jahr} hat noch kein Datum. <Link href={schrittPfad(id, "datum")} className="font-bold text-accent">Datum eintragen</Link></p>
      ) : hin ? (
        <RundmailEditor key={r?.updated ?? "neu"} rundmail={r} lager={{ id: lager.id, jahr: lager.jahr, zeitraum: lagerAngaben(lager).zeitraum }} dokumente={dokumente} adressen={adressen} angemeldete={angemeldete}
          post={post} ich={planung?.mail_an || email} heute={heute} website={siteUrl()}
          oeffentlich={lager.status !== "entwurf"} anmeldungOffen={!!planung && anmeldungOffen(lager, { ab: planung.anmeldung_ab, bis: planung.anmeldung_bis }, zuerichTag())} />
      ) : (
        <div className="mt-2">
          <Nachladen aktiv={offen > 0} />
          <p className="text-sm font-semibold text-muted">Verschickt am {formatZeitpunkt(r.gesendet)}. {r.anzahl - offen - probleme.length} von {r.anzahl} verschickt{offen ? `, ${offen} unterwegs` : ""}{probleme.length ? `, ${probleme.length} nicht angekommen` : ""}.</p>
          <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Vorschau html={(await verschicktesHtml(r.id, betreffZeile(r.betreff))) || rundmailInhalt(r, lagerAngaben(lager), dokumente, siteUrl()).html} />
            <aside className="space-y-5">
              <KopierenKnopf rundmail={r} />
              <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5">
                <h2 className="mb-3 font-display text-xl text-ink">Empfänger</h2>
                <PostStatus post={probleme} />
                <details className={probleme.length ? "mt-3 border-t border-ink/[0.07] pt-3" : ""}><summary className="cursor-pointer text-sm font-bold text-accent">Alle {eigene.length} anzeigen</summary><ul className="mt-2 space-y-1 text-sm text-ink">{eigene.map((m) => <li key={m.id} className="wrap-anywhere">{m.an}</li>)}</ul></details>
              </section>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
