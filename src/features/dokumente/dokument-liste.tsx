import { Download, Lock, LockOpen } from "lucide-react";
import { documentHref } from "./links";
import type { DokumentRecord } from "@/lib/pb-types";
import { FamilyUnlock } from "@/features/familie/family-unlock";
import { cn } from "@/lib/utils";

export function DokumentListe({ jahr, dokumente, locked, weiterId }: {
  jahr: number;
  dokumente?: DokumentRecord[];
  locked: boolean;
  weiterId: string;
}) {
  if (!dokumente?.length) {
    return (
      <p className="rounded-2xl bg-white p-5 text-sm text-muted">
        {dokumente
          ? "Noch keine Dokumente – sie erscheinen hier, sobald die Lagerleitung sie hochlädt."
          : "Dokumente sind vorübergehend nicht erreichbar. Bitte lade die Seite in Kürze neu."}
      </p>
    );
  }
  return (
    <>
      {/* Eine Liste in der Reihenfolge, die die Lagerleitung im Cockpit festlegt. */}
      <ul
        style={{ "--zeilen": Math.ceil(dokumente.length / 2) } as React.CSSProperties}
        className={cn("divide-y divide-ink/[0.07] overflow-hidden rounded-2xl bg-white", dokumente.length > 1 && ZWEISPALTIG)}
      >
        {dokumente.map((d) => (
          <DocumentRow
            key={d.id}
            doc={d}
            jahr={jahr}
            locked={locked}
            autoOpen={d.id === weiterId}
          />
        ))}
      </ul>
      {locked && dokumente.some((d) => d.sensibel) ? (
        <p className="mt-2 px-1 text-xs text-muted">
          Dokumente mit Schloss öffnen nach der einmaligen Eingabe des Lagerpassworts.
        </p>
      ) : null}
    </>
  );
}

// Am Desktop erst die linke, dann die rechte Spalte. Die Linie unter der letzten Zeile schneidet der Rand ab.
const ZWEISPALTIG =
  "lg:relative lg:grid lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-[repeat(var(--zeilen),auto)] lg:divide-y-0 lg:*:shadow-[0_1px_0_rgb(16_38_65/7%)] lg:before:absolute lg:before:inset-y-0 lg:before:left-1/2 lg:before:w-px lg:before:bg-ink/[0.07]";

const ROW =
  "flex min-h-[4.5rem] w-full items-center gap-2.5 px-3 py-3 text-left transition hover:bg-accent/5 active:bg-sand focus-visible:outline-offset-[-3px] min-[381px]:gap-3.5 min-[381px]:px-4";

// In der Linkliste eines Screenreaders fehlt der Seitentitel mit dem Jahr.
function documentTitle(name: string, jahr: number) {
  const year = String(jahr);
  if (name.startsWith(year + " ")) return <><span className="sr-only">{year}</span>{name.slice(year.length)}</>;
  if (name.endsWith(" " + year)) return <>{name.slice(0, -year.length)}<span className="sr-only">{year}</span></>;
  return name;
}

function DocumentRow({
  doc,
  jahr,
  locked,
  autoOpen,
}: {
  doc: DokumentRecord;
  jahr: number;
  locked: boolean;
  autoOpen: boolean;
}) {
  const fileType = doc.datei.toLowerCase().endsWith(".docx") ? "DOC" : "PDF";
  const content = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-xs font-bold tracking-wide text-[color-mix(in_srgb,var(--color-accent)_75%,var(--color-ink))]">
        {fileType}
      </span>
      <span className="min-w-0 flex-1 hyphens-auto wrap-anywhere font-semibold leading-snug text-ink min-[381px]:text-[1.02rem]">
        {documentTitle(doc.name, jahr)}
      </span>
      {/* Geschützt: Schloss links vom Download-Knopf, geschlossen bis das Passwort stimmt, danach offen. */}
      {doc.sensibel ? (
        locked ? (
          <Lock className="size-5 shrink-0 text-ink/60" aria-label="Mit Lagerpasswort geschützt" />
        ) : (
          <LockOpen className="size-5 shrink-0 text-accent" aria-label="Freigeschaltet" />
        )
      ) : null}
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-white">
        <Download className="size-[1.1rem]" aria-hidden />
      </span>
    </>
  );

  return (
    <li>
      {doc.sensibel ? (
        // Geschützt: immer dieselbe Komponente, damit das Passwortfenster das Neuladen übersteht.
        <FamilyUnlock href={documentHref(doc)} locked={locked} autoOpen={autoOpen} className={ROW}>
          {content}
        </FamilyUnlock>
      ) : (
        <a href={documentHref(doc)} target="_blank" rel="noopener noreferrer" className={ROW}>
          {content}
        </a>
      )}
    </li>
  );
}
