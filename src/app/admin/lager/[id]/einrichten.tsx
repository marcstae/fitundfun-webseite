"use client";

import * as React from "react";
import Link from "next/link";
import { Abschnitt, ABSCHNITT_KNOPF } from "@/components/edit/abschnitt";
import { DatumFormular, FotosFormular, LagerLoeschen, Veroeffentlichung } from "@/features/lager/abschnitte";
import { AnmeldezeitraumFormular, KontoFormular, PreiseFormular } from "@/features/planung/abschnitte";
import type { Vorschlag } from "@/features/planung/queries";
import type { anmeldestand, Schritt, SchrittId } from "@/features/planung/stand";
import type { Lagerplanung } from "@/features/planung/tarife";
import type { Archivfoto, LagerRecord } from "@/lib/pb-types";
import { Anmeldesatz } from "../../anmeldesatz";

/** Alles, was man für ein Lager einstellt, an einem Ort: eine Liste, die sagt, was fehlt. */
export function Einrichten({ lager, planung, vorschlag, aktuelles, fotoUrl, archivfotos, mitFotos, ohneDokumente, heute, stand, schritte, start }: {
  lager: LagerRecord; planung: Lagerplanung | null; vorschlag: Vorschlag; aktuelles: LagerRecord | null; fotoUrl: string; archivfotos: Archivfoto[] | null; mitFotos: boolean; ohneDokumente: boolean;
  heute: string; stand: ReturnType<typeof anmeldestand>; schritte: Schritt[]; start: string;
}) {
  const [offen, setOffen] = React.useState(start);
  // Nur sich selbst: Bis die neuen Daten da sind, kann schon der nächste Abschnitt offen sein.
  const schliessen = (id: SchrittId) => () => setOffen((o) => (o === id ? "" : o));
  const planen = { lagerId: lager.id, planung, vorschlag }, bearbeiten = { lager, fotoUrl };
  const formulare: Partial<Record<SchrittId, React.ReactNode>> = {
    datum: <DatumFormular {...bearbeiten} schliessen={schliessen("datum")} />,
    anmeldung: <AnmeldezeitraumFormular {...planen} schliessen={schliessen("anmeldung")} />,
    preise: <PreiseFormular {...planen} schliessen={schliessen("preise")} />,
    konto: <KontoFormular {...planen} schliessen={schliessen("konto")} />,
    veroeffentlichung: <Veroeffentlichung {...bearbeiten} aktuelles={aktuelles} heute={heute} ohneDokumente={ohneDokumente} />,
    fotos: <FotosFormular {...bearbeiten} schliessen={schliessen("fotos")} archivfotos={archivfotos} />,
  };
  return (
    <div className="pb-4">
      {stand.art === "aus" ? null : <Anmeldesatz stand={stand} />}
      <div className="overflow-clip rounded-[1.5rem] border border-ink/10 bg-white">
        {schritte.map((s) => (
          // Veröffentlichen ist kein Formular: Die Knöpfe stehen immer da und fragen selbst nach.
          <Abschnitt key={s.id} {...s} offen={offen === s.id || s.id === "veroeffentlichung"} oeffnen={() => setOffen(s.id)}
            knopf={s.id === "passwort" ? <Link href="/admin/konto#lagerpasswort" aria-label={`Lagerpasswort: ${s.knopf}`} className={ABSCHNITT_KNOPF}>{s.knopf}</Link> : s.knopf}>
            {formulare[s.id]}
          </Abschnitt>
        ))}
      </div>
      <LagerLoeschen lager={lager} mitFotos={mitFotos} />
    </div>
  );
}
