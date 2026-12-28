import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { AnmeldungEditor } from "@/features/anmeldung/anmeldung-editor";
import { PostStatus } from "@/features/anmeldung/post-status";
import { anmeldungLaden, lagerLaden } from "@/features/anmeldung/queries";

export const metadata = { title: "Anmeldung" };

const ZEIT = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", dateStyle: "long", timeStyle: "short" });

export default async function AnmeldungPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lager?: string }> }) {
  const { id } = await params;
  const neu = id === "neu";
  const daten = neu ? null : await anmeldungLaden(id);
  const lager = neu ? await lagerLaden((await searchParams).lager ?? "") : daten?.lager;
  if (!lager || (!neu && !daten)) notFound();
  const a = daten?.anmeldung;
  return (
    <div className="pb-4">
      <Link href={`/admin/anmeldungen?lager=${lager.id}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Anmeldungen {lager.jahr}</Link>
      <h1 className="camp-display mt-2 wrap-anywhere text-3xl text-ink sm:text-5xl">{a ? `${a.kontakt.vorname} ${a.kontakt.nachname}` : "Anmeldung erfassen"}</h1>
      {a ? <p className="mt-2 text-sm font-semibold text-muted">{a.status === "storniert" ? "Storniert. " : ""}{a.quelle === "cockpit" ? "Von Hand erfasst" : "Eingegangen"} am {ZEIT.format(new Date(a.created))}{a.bestaetigt ? `, bestätigt am ${ZEIT.format(new Date(a.bestaetigt))}` : ""}</p> : null}
      {!lager.datum_von || !lager.datum_bis ? (
        <p className="mt-6 rounded-2xl bg-white p-5">Das Lager {lager.jahr} hat noch kein Datum. <Link href={`/admin/lager/${lager.id}`} className="font-bold text-accent">Datum eintragen</Link></p>
      ) : (
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <AnmeldungEditor key={a?.updated ?? "neu"} lager={{ id: lager.id, von: lager.datum_von.slice(0, 10), bis: lager.datum_bis.slice(0, 10) }} anmeldung={a ?? null} />
          {a ? (
            <aside className="space-y-5">
              <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5">
                <h2 className="font-display text-xl text-ink">PDF</h2>
                <ul className="mt-2">
                  {a.pdf.map((name, i) => ({ name, i })).reverse().map(({ name, i }) => (
                    <li key={name}><a href={`/api/pdf/anmeldungen/${a.id}?fassung=${i}`} target="_blank" className="flex min-h-11 items-center gap-2 font-semibold text-accent">
                      <FileText className="size-5" aria-hidden /> {a.pdf.length === 1 ? "Anmeldung öffnen" : i === a.pdf.length - 1 ? "Neueste Fassung" : i ? `Fassung ${i + 1}` : "Original"}
                    </a></li>
                  ))}
                </ul>
              </section>
              {daten.post.length ? <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5"><h2 className="mb-3 font-display text-xl text-ink">E-Mails</h2><PostStatus post={daten.post} /></section> : null}
            </aside>
          ) : null}
        </div>
      )}
    </div>
  );
}
