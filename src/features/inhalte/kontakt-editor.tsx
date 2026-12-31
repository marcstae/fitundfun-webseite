"use client";

import * as React from "react";
import { toast } from "sonner";
import { DirtySaveBar, useFormular, useSaveAction } from "@/components/edit/save-dialog";
import { geaendert } from "@/lib/cockpit";
import { KONTAKT_TITEL, notfallKontakt, NOTFALL_STANDARD } from "./inhaltsseiten";
import { telefonGueltig } from "@/lib/telefon";
import type { SeiteRecord } from "@/lib/pb-types";
import { Block, Feld, seiteSpeichern } from "./inhaltsseiten-editor";

function formularAus(seite: SeiteRecord | null) {
  return { titel: seite?.titel || KONTAKT_TITEL, notfall: notfallKontakt(seite?.daten) };
}

export function KontaktEditor({ seite: initial }: { seite: SeiteRecord | null }) {
  const [seite, setSeite] = React.useState(initial);
  const { wert, setWert, dirty, nachSpeichern } = useFormular(formularAus(seite));
  const { saving, run } = useSaveAction();
  const setNotfall = (key: "name" | "telefon", value: string) =>
    setWert((w) => ({ ...w, notfall: { ...w.notfall, [key]: value } }));

  const save = async () => {
    const notfall = { name: wert.notfall.name.trim(), telefon: wert.notfall.telefon.trim() };
    if (notfall.telefon && !telefonGueltig(notfall.telefon)) {
      toast.error("Bitte eine Telefonnummer mit mindestens drei Ziffern eingeben oder das Feld leer lassen.");
      return;
    }
    await run(async () => {
      const neu = { titel: wert.titel.trim() || KONTAKT_TITEL, notfall: notfallKontakt({ notfall }) };
      const delta = geaendert(seite && formularAus(seite), neu);
      const saved = await seiteSpeichern(seite, "kontakt", {
        titel: delta.titel,
        daten: delta.notfall && { notfall },
      });
      setSeite(saved);
      nachSpeichern(wert, formularAus(saved));
    });
  };

  return (
    <div className="space-y-5">
      <Block titel="Seitentext" text="Überschrift oben auf der Kontaktseite.">
        <Feld id="ko-titel" label="Überschrift" hinweis={`Leer lassen für «${KONTAKT_TITEL}».`} value={wert.titel} onChange={(titel) => setWert((w) => ({ ...w, titel }))} />
      </Block>
      <Block
        titel="Notfall auf der Piste"
        text="Erscheint zuoberst auf der Kontaktseite mit rotem Anruf-Knopf, ohne Lagerpasswort. Telefonnummer leer lassen, um die Karte auszublenden."
      >
        <Feld id="ko-notfall-name" label="Bezeichnung" hinweis={`Leer lassen für «${NOTFALL_STANDARD.name}».`} value={wert.notfall.name} onChange={(v) => setNotfall("name", v)} />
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
