"use client";

import { useState } from "react";
import { DirtySaveBar, useFormular, useSaveAction } from "@/components/edit/save-dialog";
import { Label } from "@/components/ui/label";
import { geaendert } from "@/lib/cockpit";
import type { SeiteRecord } from "@/lib/pb-types";
import { archivTexte } from "./inhaltsseiten";
import { Block, Feld, seiteSpeichern } from "./inhaltsseiten-editor";

export function ArchivEditor({ seite: initial }: { seite: SeiteRecord | null }) {
  const [seite, setSeite] = useState(initial);
  const { wert, setWert, dirty, nachSpeichern } = useFormular(archivTexte(seite));
  const { saving, run } = useSaveAction();
  const feld = (key: keyof typeof wert) => ({
    id: "archiv-" + key,
    value: wert[key],
    onChange: (v: string) => setWert((w) => ({ ...w, [key]: v })),
  });
  const speichern = () => run(async () => {
    const { titel, inhalt, ...daten } = geaendert(seite && archivTexte(seite), wert);
    const neu = await seiteSpeichern(seite, "archiv", { titel, inhalt, daten });
    setSeite(neu);
    nachSpeichern(wert, archivTexte(neu));
  });

  return (
    <div className="space-y-5">
      <Block titel="Seitenanfang" text="Leere Überschriften erhalten den Standardtext. Die Einleitung kannst du weglassen.">
        <Feld label="Seitentitel" {...feld("titel")} />
        <div className="space-y-2">
          <Label htmlFor="archiv-inhalt">Einleitung</Label>
          <textarea id="archiv-inhalt" rows={4} value={wert.inhalt} onChange={(e) => feld("inhalt").onChange(e.target.value)}
            className="w-full rounded-xl border border-ink/15 px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-accent" />
        </div>
      </Block>
      <Block titel="Aktuelles Lager" text="Der Kartentext erscheint unter dem Lagerdatum.">
        <Feld label="Überschrift zum aktuellen Lager" {...feld("aktuell")} />
        <Feld label="Kartentext" {...feld("aktuellText")} />
      </Block>
      <Block titel="Vergangene Lager" text="Die Beschreibung eines einzelnen Jahres bearbeitest du direkt beim Lager.">
        <Feld label="Kleine Zeile über der Überschrift" {...feld("rueckblick")} />
        <Feld label="Überschrift zu den vergangenen Lagern" {...feld("vergangen")} />
        <Feld label="Kartentext für Lager ohne Beschreibung" {...feld("ersatztext")} />
      </Block>
      <DirtySaveBar dirty={dirty} saving={saving} onSave={speichern} />
    </div>
  );
}
