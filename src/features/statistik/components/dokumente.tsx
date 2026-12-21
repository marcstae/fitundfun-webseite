import { Kasten } from "./kasten";
import { Balkenzeile, Leer } from "./ranglisten";
import Link from "next/link";
import { type Dokument } from "../queries";
import { CircleAlert, Lock } from "lucide-react";
import type { LagerRecord } from "@/lib/pb-types";
import { type Auswertung } from "../typen";
import { kurzDatum, zuerichTag } from "../zeitraum";

const ZULETZT = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
/** PocketBase-Zeitstempel («2026-11-20 10:00:00.000Z») als Schweizer Tag; leer bleibt leer. */
const pbTag = (zeit: string | undefined) => (zeit ? zuerichTag(new Date(zeit.replace(" ", "T"))) : "");

/** Wer ein Dokument geladen hat: Reiter «Besucher». */
const personenLink = (id: string) => `/admin/statistik/besucher?dokument=${id}`;

/** Dokumente des Lagers, auch nie geöffnete: Personen im Zeitraum und seit der letzten Änderung. */
export function DokumenteLager({ daten, lager, dokumente }: { daten: Auswertung; lager: LagerRecord | null; dokumente: Dokument[] }) {
  const seit = new Map(daten.dokumentSeit.map((d) => [d.dokument, d.personen]));
  const personen = new Map(daten.dokumente.map((d) => [d.dokument, d.personen]));
  const zeilen = dokumente.map((d) => ({ ...d, imZeitraum: personen.get(d.id) ?? 0 })).sort((a, b) => b.imZeitraum - a.imZeitraum);
  const max = Math.max(1, ...zeilen.map((z) => z.imZeitraum));
  const eigene = new Set(dokumente.map((d) => d.id));
  const andere = daten.dokumente.filter((d) => !eigene.has(d.dokument));
  return (
    <Kasten
      titel={lager ? `Dokumente Lager ${lager.jahr}` : "Dokumente"}
      text="Verschiedene Besucher pro Dokument im Zeitraum."
    >
      {zeilen.length ? (
        <ul className="space-y-4">
          {zeilen.map((d) => (
            <li key={d.id} className="text-sm">
              <div className="min-w-0">
                {d.imZeitraum ? (
                  <Link href={personenLink(d.id)} className="break-words font-semibold text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink">
                    {d.name}
                  </Link>
                ) : (
                  <p className="break-words font-semibold text-ink">{d.name}</p>
                )}
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  {d.sensibel ? (
                    <span className="inline-flex items-center gap-1">
                      <Lock className="size-3" aria-hidden /> geschützt
                    </span>
                  ) : null}
                  {d.updated ? (
                    <span>
                      {seit.get(d.id) ?? 0} {(seit.get(d.id) ?? 0) === 1 ? "Person" : "Personen"} seit Änderung am {kurzDatum(pbTag(d.updated))}
                    </span>
                  ) : null}
                  {d.imZeitraum === 0 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                      <CircleAlert className="size-3.5" aria-hidden /> im Zeitraum nicht geöffnet
                    </span>
                  ) : null}
                </p>
              </div>
              <Balkenzeile anzahl={d.imZeitraum} max={max} />
            </li>
          ))}
        </ul>
      ) : (
        <Leer />
      )}
      {andere.length ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer py-1 font-bold text-ink">Andere Lager ({andere.length} Dokumente mit Downloads)</summary>
          <ul className="mt-2 divide-y divide-ink/5">
            {andere.map((d) => (
              <li key={`${d.sammlung}-${d.dokument}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 break-words">
                  <Link href={personenLink(d.dokument)} className="underline decoration-ink/20 underline-offset-4 hover:decoration-ink">
                    {d.name || "Gelöschtes Dokument"}
                  </Link>{" "}
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    {d.jahr ? `Lager ${d.jahr}` : ""}
                    {d.sammlung === "dokumente_intern" ? (
                      <>
                        {" · "}
                        <Lock className="size-3" aria-hidden /> geschützt
                      </>
                    ) : null}
                  </span>
                </span>
                <span className="text-xs text-muted">
                  <strong className="text-sm text-ink">{d.personen}</strong> {d.personen === 1 ? "Person" : "Personen"} · zuletzt {ZULETZT.format(new Date(d.zuletzt.replace(" ", "T")))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Kasten>
  );
}
