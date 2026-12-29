import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, TriangleAlert } from "lucide-react";
import { PostStatus } from "@/features/anmeldung/post-status";
import { Schritte } from "@/features/rechnung/knoepfe";
import { hindernis, kennungAnmeldung, rechnungLaden } from "@/features/rechnung/queries";
import { franken } from "@/features/rechnung/rechnen";
import { RechnungEditor } from "@/features/rechnung/rechnung-editor";
import { formatTag } from "@/lib/datum";
import { lagerPfad } from "@/lib/pfade";
import { lagerTitel } from "../../../../titel";

export const generateMetadata = lagerTitel("Rechnung");

const STATUS = { entwurf: "Entwurf", gesendet: "Offen", bezahlt: "Bezahlt", storniert: "Storniert" };

export default async function RechnungPage({ params }: { params: Promise<{ id: string; rechnung: string }> }) {
  const { id, rechnung } = await params, daten = await rechnungLaden(rechnung);
  if (daten?.lager.id !== id) notFound();
  const { rechnung: r, lager, planung, post, anmeldung } = daten;
  const fehlt = r.status === "entwurf" ? hindernis(r, planung, anmeldung?.status) : "";
  const geaendert = r.status !== "storniert" && anmeldung && kennungAnmeldung(anmeldung) !== r.stand_anmeldung;
  return (
    <div className="pb-4">
      <Link href={lagerPfad(id, "rechnungen")} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Rechnungen {lager.jahr}</Link>
      <h1 className="camp-display mt-2 wrap-anywhere text-3xl text-ink sm:text-5xl">{r.an.name}</h1>
      <p className="mt-2 text-sm font-semibold text-muted">
        {[STATUS[r.status], r.nummer && `Nr. ${r.nummer}`, r.gesendet && `verschickt am ${formatTag(r.gesendet)}`, r.bezahlt && `bezahlt am ${formatTag(r.bezahlt)}`].filter(Boolean).join(", ")}{anmeldung ? <>. <Link href={lagerPfad(id, "anmeldungen", anmeldung.id)} className="text-accent hover:underline">Zur Anmeldung</Link></> : null}
      </p>
      {geaendert ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          <TriangleAlert className="size-5 shrink-0" aria-hidden /> Die Anmeldung wurde seither geändert. {r.status === "entwurf" ? "«Neu berechnen» übernimmt die neuen Angaben." : "Stimmt der Betrag nicht mehr: stornieren und eine neue Rechnung erstellen."}
        </p>
      ) : null}
      {r.status === "entwurf" ? <div className="mt-6 max-w-4xl"><RechnungEditor key={r.updated} rechnung={r} fehlt={fehlt} /></div> : (
        <div className="mt-6 max-w-2xl space-y-5">
          <Schritte id={r.id} lager={id} status={r.status} email={r.email} />
          <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7">
            <p className="flex items-baseline justify-between text-lg font-bold text-ink"><span>Total</span><span className="tabular-nums">CHF {franken(r.total)}</span></p>
            {r.pdf ? <a href={`/api/pdf/rechnungen/${r.id}`} target="_blank" className="mt-2 flex min-h-11 items-center gap-2 font-semibold text-accent"><FileText className="size-5" aria-hidden /> Rechnung öffnen</a> : null}
          </section>
          {post.length ? <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7"><h2 className="mb-3 font-display text-xl text-ink">E-Mails</h2><PostStatus post={post} /></section> : null}
        </div>
      )}
    </div>
  );
}
