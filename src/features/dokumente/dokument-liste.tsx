import { Download, Lock, LockOpen } from "lucide-react";
import { documentHref } from "./links";
import type { DokumentRecord } from "@/lib/pb-types";
import { FamilyUnlock } from "@/features/auth/family-unlock";

export function DokumentListe({ dokumente, locked, weiterId }: {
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
      <ul className="divide-y divide-ink/[0.07] overflow-hidden rounded-2xl bg-white">
        {dokumente.map((d) => (
          <DocumentRow
            key={d.id}
            doc={d}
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

const ROW =
  "flex min-h-[4.5rem] w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-sand/60 active:bg-sand";

function DocumentRow({
  doc,
  locked,
  autoOpen,
}: {
  doc: DokumentRecord;
  locked: boolean;
  autoOpen: boolean;
}) {
  const fileType = doc.datei.toLowerCase().endsWith(".docx") ? "DOC" : "PDF";
  const content = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-[0.7rem] font-bold tracking-wide text-accent">
        {fileType}
      </span>
      <span className="min-w-0 flex-1 text-[1.02rem] font-semibold leading-snug text-ink">{doc.name}</span>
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
