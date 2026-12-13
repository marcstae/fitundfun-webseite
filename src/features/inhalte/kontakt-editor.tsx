"use client";

import * as React from "react";
import { toast } from "sonner";
import { DirtySaveBar, useFormular, useSaveAction } from "@/components/edit/save-dialog";
import { KONTAKT_TITEL, notfallKontakt, objekt, telefonGueltig } from "./inhaltsseiten";
import type { SeiteRecord } from "@/lib/pb-types";
import { Block, Feld, seiteSpeichern } from "./inhaltsseiten-editor";

export function KontaktEditor({ seite }: { seite: SeiteRecord | null }) {
  const [id, setId] = React.useState(seite?.id);
  const { wert, setWert, dirty, nachSpeichern } = useFormular({
    titel: seite?.titel || KONTAKT_TITEL,
    notfall: notfallKontakt(seite?.daten),
  });
  const { saving, run } = useSaveAction();
  const setNotfall = (key: "name" | "telefon", value: string) =>
    setWert((w) => ({ ...w, notfall: { ...w.notfall, [key]: value } }));

  const save = async () => {
    const notfall = { name: wert.notfall.name.trim(), telefon: wert.notfall.telefon.trim() };
    if (notfall.telefon && !telefonGueltig(notfall.telefon)) {
      toast.error("Die Notfallnummer darf nur Ziffern, Leerzeichen und + ( ) / - enthalten.");
      return;
    }
    const abgeschickt = wert;
    const neu = { titel: wert.titel.trim() || KONTAKT_TITEL, notfall: notfallKontakt({ notfall }) };
    await run(async () => {
      // Andere Angaben in seiten.daten bleiben erhalten.
      const saved = await seiteSpeichern(id, "kontakt", { titel: neu.titel, daten: { ...objekt(seite?.daten), notfall } });
      setId(saved.id);
      nachSpeichern(abgeschickt, neu);
    });
  };

  return (
    <div className="space-y-5">
      <Block titel="Seitentext" text="Überschrift oben auf der Kontaktseite.">
        <Feld id="ko-titel" label="Überschrift" value={wert.titel} onChange={(titel) => setWert((w) => ({ ...w, titel }))} />
      </Block>
      <Block
        titel="Notfall auf der Piste"
        text="Erscheint zuoberst auf der Kontaktseite mit rotem Anruf-Knopf, ohne Lagerpasswort. Telefonnummer leer lassen, um die Karte auszublenden."
      >
        <Feld id="ko-notfall-name" label="Bezeichnung" value={wert.notfall.name} onChange={(v) => setNotfall("name", v)} />
        <Feld
          id="ko-notfall-telefon"
          label="Telefonnummer"
          type="tel"
          hinweis="Am besten mit +41, damit der Anruf auch mit ausländischer SIM klappt."
          value={wert.notfall.telefon}
          onChange={(v) => setNotfall("telefon", v)}
        />
      </Block>
      <DirtySaveBar dirty={dirty} saving={saving} onSave={save} />
    </div>
  );
}
