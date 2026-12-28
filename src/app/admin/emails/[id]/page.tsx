import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { lagerAngaben } from "@/features/anmeldung/annehmen";
import { istOffen } from "@/features/anmeldung/personen";
import { Nachladen, PostStatus } from "@/features/anmeldung/post-status";
import { requireEditor } from "@/features/auth/admin-auth";
import { betreffZeile } from "@/features/post/mail";
import { rundmailLaden, verschicktesHtml } from "@/features/rundmail/queries";
import { KopierenKnopf, RundmailEditor, Vorschau } from "@/features/rundmail/rundmail-editor";
import { rundmailInhalt } from "@/features/rundmail/rundmail";
import { formatTag, zuerichTag } from "@/lib/datum";
import { siteUrl } from "@/lib/site";

export const metadata = { title: "E-Mail" };

export default async function EmailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lager?: string }> }) {
  const { id } = await params;
  const daten = await rundmailLaden(id === "neu" ? null : id, (await searchParams).lager);
  if (!daten) notFound();
  const { rundmail: r, lager, planung, dokumente, adressen, angemeldete, post, heute } = daten;
  const { email } = await requireEditor();
  const hin = !r || r.status === "entwurf";
  const eigene = r ? post.filter((m) => m.betreff === betreffZeile(r.betreff)) : [];
  const probleme = eigene.filter((m) => m.status === "fehler" || m.status === "unklar");
  const offen = eigene.filter((m) => m.status === "wartend" || m.status === "sendet").length;
  return (
    <div className="pb-4">
      <Link href={`/admin/emails?lager=${lager.id}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="size-4" /> E-Mails {lager.jahr}</Link>
      <h1 className="camp-display mt-2 wrap-anywhere text-3xl text-ink sm:text-5xl">{r?.betreff || "Neue E-Mail"}</h1>
      {!lager.datum_von || !lager.datum_bis ? (
        <p className="mt-6 rounded-2xl bg-white p-5">Das Lager {lager.jahr} hat noch kein Datum. <Link href={`/admin/lager/${lager.id}`} className="font-bold text-accent">Datum eintragen</Link></p>
      ) : hin ? (
        <RundmailEditor key={r?.updated ?? "neu"} rundmail={r} lager={{ id: lager.id, jahr: lager.jahr, zeitraum: lagerAngaben(lager).zeitraum }} dokumente={dokumente} adressen={adressen} angemeldete={angemeldete}
          post={post} antwortAn={planung?.mail_an ?? ""} ich={planung?.mail_an || email} heute={heute} website={siteUrl()}
          oeffentlich={lager.status !== "entwurf"} anmeldungOffen={!!planung && lager.status === "veroeffentlicht" && istOffen({ ab: planung.anmeldung_ab, bis: planung.anmeldung_bis }, zuerichTag())} />
      ) : (
        <div className="mt-2">
          <Nachladen aktiv={offen > 0} />
          <p className="text-sm font-semibold text-muted">Verschickt am {formatTag(r.gesendet)}. {r.anzahl - offen - probleme.length} von {r.anzahl} verschickt{offen ? `, ${offen} unterwegs` : ""}{probleme.length ? `, ${probleme.length} nicht angekommen` : ""}.</p>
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
