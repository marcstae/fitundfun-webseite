"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MediaField } from "./hero-settings";
import { BILDFORMATE, Dropzone, useDateiUrl } from "@/components/edit/dropzone";
import { MinimalEditor } from "@/components/edit/minimal-editor";
import { DirtySaveBar, useFormular, useSaveAction } from "@/components/edit/save-dialog";
import { INHALT_ICONS } from "./inhalt-icons";
import {
  type Eintrag,
  fotoDatei,
  ICONS,
  type IconKey,
  LAGERHAUS_EINLEITUNG,
  LAGERHAUS_TITEL,
  type LagerhausInhalt,
  lagerhausInhalt,
  MOTIVE,
} from "./inhaltsseiten";
import { publicFileUrl, isValidHttpUrl } from "@/lib/url";
import { geaendert } from "@/lib/cockpit";
import { sanitizeRichText } from "@/lib/sanitize";
import { getauscht } from "@/lib/utils";
import type { SeiteRecord } from "@/lib/pb-types";
import { Block, Feld, seiteSpeichern } from "./inhaltsseiten-editor";

const FELD =
  "w-full rounded-xl border border-ink/15 bg-white px-4 text-base text-ink placeholder:text-muted/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

const ohneLeere = (eintraege: Eintrag[]) =>
  eintraege.map((e) => ({ ...e, titel: e.titel.trim(), text: e.text.trim() })).filter((e) => e.titel || e.text);

function formularAus(seite: SeiteRecord | null) {
  return {
    titel: seite?.titel || LAGERHAUS_TITEL,
    einleitung: sanitizeRichText(seite?.inhalt ?? LAGERHAUS_EINLEITUNG),
    haus: lagerhausInhalt(seite?.daten),
  };
}

export function LagerhausEditor({ seite: initial }: { seite: SeiteRecord | null }) {
  const [seite, setSeite] = React.useState(initial);
  const geladen = React.useMemo(() => formularAus(seite), [seite]);
  // Neu gewählte Fotos nach ihrer Kennung (Eintrag.bild), bis sie gespeichert sind.
  const [fotos, setFotos] = React.useState<Record<string, File>>({});
  const { wert, setWert, dirty, nachSpeichern } = useFormular(geladen);
  const { saving, run } = useSaveAction();
  const haus = wert.haus;
  const setHaus = <K extends keyof LagerhausInhalt>(key: K, value: LagerhausInhalt[K]) =>
    setWert((w) => ({ ...w, haus: { ...w.haus, [key]: value } }));

  const save = async () => {
    if (!haus.name.trim() || !haus.adresse.trim()) {
      toast.error("Name und Adresse des Hauses dürfen nicht leer sein.");
      return;
    }
    if (haus.website.trim() && !isValidHttpUrl(haus.website.trim())) {
      toast.error("Der Link zur Website ist ungültig. Er muss mit https:// beginnen.");
      return;
    }
    const abgeschickt = wert;
    const neu = {
      titel: wert.titel.trim() || LAGERHAUS_TITEL,
      einleitung: sanitizeRichText(wert.einleitung),
      haus: {
        ...haus,
        name: haus.name.trim(),
        adresse: haus.adresse.trim(),
        website: haus.website.trim(),
        infosTitel: haus.infosTitel.trim(),
        hinweis: haus.hinweis.trim(),
        fakten: ohneLeere(haus.fakten),
        infos: ohneLeere(haus.infos),
      },
    };
    const bilder = seite?.bilder ?? [];
    await run(async () => {
      const neueFotos = neu.haus.infos.flatMap(({ bild }) =>
        bild && fotos[bild] && !fotoDatei(bilder, { bild }) ? [verkleinert(fotos[bild], bild)] : []
      );
      const saved = await seiteSpeichern(seite, "lagerhaus", {
        titel: !seite || neu.titel !== geladen.titel ? neu.titel : undefined,
        inhalt: !seite || neu.einleitung !== geladen.einleitung ? neu.einleitung : undefined,
        daten: geaendert(seite ? geladen.haus : null, neu.haus),
        bilder: {
          neu: await Promise.all(neueFotos),
          // Ersetzte und entfernte Fotos, dazu das frühere Hausbild.
          weg: bilder.filter((name) => !neu.haus.infos.some((info) => fotoDatei([name], info))),
        },
      });
      setSeite(saved);
      nachSpeichern(abgeschickt, formularAus(saved));
    });
  };

  return (
    <div className="space-y-5">
      <Block titel="Winterplakat" text="Der Name steht auf dem Plakat, darunter die Knöpfe zu Google Maps und zur Website des Hauses.">
        <Feld id="lh-name" label="Name des Hauses" value={haus.name} onChange={(v) => setHaus("name", v)} />
        <Feld
          id="lh-adresse"
          label="Adresse"
          hinweis="Für den Google-Maps-Link auf der Lagerhaus- und den Lagerseiten."
          value={haus.adresse}
          onChange={(v) => setHaus("adresse", v)}
        />
        <Feld
          id="lh-website"
          label="Website des Hauses"
          hinweis="Leer lassen, wenn kein Website-Knopf erscheinen soll."
          type="url"
          value={haus.website}
          onChange={(v) => setHaus("website", v)}
        />
      </Block>

      <Block titel="Einleitung" text="Der Text vor den aufklappbaren Infos.">
        <MinimalEditor label="Einleitung" value={wert.einleitung} onChange={(einleitung) => setWert((w) => ({ ...w, einleitung }))} />
      </Block>

      <Block titel="Kurzfakten" text="Kurze Hinweise mit Symbolen direkt unter dem Plakat.">
        <EintragListe name="Kurzfakt" eintraege={haus.fakten} onChange={(v) => setHaus("fakten", v)} />
      </Block>

      <Block titel="Abschnitt mit Infos" text="Einträge mit Titel und Text lassen sich aufklappen und zeigen dann ihr Foto. Ohne eigenes Foto erscheint bei Anreise, Essen, Bett und Spiele eine Illustration.">
        <Feld id="lh-infos-titel" label="Überschrift" hinweis="Leer lassen, um die Überschrift auszublenden." value={haus.infosTitel} onChange={(v) => setHaus("infosTitel", v)} />
        <EintragListe
          name="Info"
          eintraege={haus.infos}
          onChange={(v) => setHaus("infos", v)}
          zusatz={(info, aendern) => {
            const datei = fotoDatei(seite?.bilder, info);
            return (
              <Fotofeld
                disabled={saving}
                neu={info.bild ? fotos[info.bild] : undefined}
                gespeichert={seite && datei ? publicFileUrl("seiten", seite.id, datei) : ""}
                illustration={MOTIVE[info.icon]}
                onChange={(foto) => {
                  const bild = foto ? "foto" + Date.now() : undefined;
                  if (bild && foto) setFotos((f) => ({ ...f, [bild]: foto }));
                  aendern({ bild });
                }}
              />
            );
          }}
        />
      </Block>

      <Block titel="Fussnote" text="Kleiner Hinweis ganz unten, z. B. woher die Angaben stammen. Leer lassen für keine.">
        <Feld id="lh-hinweis" label="Fussnote" value={haus.hinweis} onChange={(v) => setHaus("hinweis", v)} />
      </Block>

      <DirtySaveBar dirty={dirty} saving={saving} onSave={save} />
    </div>
  );
}

/** Handyfotos auf 1600 px verkleinern. Dabei fallen auch Aufnahmeort und Gerät aus der Datei. */
async function verkleinert(foto: File, name: string) {
  const bild = new Image();
  bild.src = URL.createObjectURL(foto);
  try {
    await bild.decode();
    const faktor = Math.min(1, 1600 / Math.max(bild.naturalWidth, bild.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bild.naturalWidth * faktor);
    canvas.height = Math.round(bild.naturalHeight * faktor);
    canvas.getContext("2d")!.drawImage(bild, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((fertig) => canvas.toBlob(fertig, "image/jpeg", 0.82));
    if (!blob) throw new Error("Foto konnte nicht verkleinert werden");
    return new File([blob], name + ".jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(bild.src);
  }
}

function Fotofeld({ neu, gespeichert, illustration, disabled, onChange }: {
  neu?: File;
  gespeichert: string;
  illustration?: string;
  disabled: boolean;
  onChange: (foto: File | null) => void;
}) {
  const eigenes = useDateiUrl(neu ?? null) || gespeichert;
  return (
    <fieldset disabled={disabled} className="min-w-0 sm:col-span-2">
      <MediaField label="Foto" current={eigenes} removeLabel="Foto entfernen" onRemove={() => onChange(null)}>
        <Dropzone
          accept={BILDFORMATE}
          formats="ein Bild (JPG, PNG oder WebP)"
          maxSizeMB={25}
          currentName={eigenes ? "Eigenes Foto" : illustration ? "Illustration" : null}
          preview={eigenes || illustration}
          label="Foto wählen"
          hint="JPG, PNG oder WebP hierher ziehen oder"
          onFile={onChange}
        />
      </MediaField>
    </fieldset>
  );
}

function EintragListe({
  name,
  eintraege,
  onChange,
  zusatz,
}: {
  name: string;
  eintraege: Eintrag[];
  onChange: (eintraege: Eintrag[]) => void;
  zusatz?: (eintrag: Eintrag, aendern: (teil: Partial<Eintrag>) => void) => React.ReactNode;
}) {
  const aendern = (index: number, teil: Partial<Eintrag>) =>
    onChange(eintraege.map((e, i) => (i === index ? { ...e, ...teil } : e)));
  const verschieben = (index: number, delta: -1 | 1) => onChange(getauscht(eintraege, index, delta));

  return (
    <div className="space-y-3">
      {eintraege.length === 0 ? <p className="text-sm text-muted">Keine Einträge.</p> : null}
      <ol className="space-y-3">
        {eintraege.map((eintrag, index) => {
          const Icon = INHALT_ICONS[eintrag.icon];
          const nr = `${name} ${index + 1}`;
          return (
            <li key={index} className="rounded-xl border border-ink/10 bg-sand/60 p-3 sm:p-4">
              <div className="flex items-start gap-3">
                <span className="mt-1 grid size-10 shrink-0 place-items-center rounded-lg bg-white text-accent">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[11rem_1fr]">
                  <select
                    aria-label={`${nr}: Symbol`}
                    value={eintrag.icon}
                    onChange={(e) => aendern(index, { icon: e.target.value as IconKey })}
                    className={`${FELD} h-12`}
                  >
                    {Object.entries(ICONS).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                  <Input aria-label={`${nr}: Titel`} placeholder="Titel" value={eintrag.titel} onChange={(e) => aendern(index, { titel: e.target.value })} />
                  <textarea
                    aria-label={`${nr}: Text`}
                    placeholder="Text (optional)"
                    rows={3}
                    value={eintrag.text}
                    onChange={(e) => aendern(index, { text: e.target.value })}
                    // Wächst mit dem Text (Chrome); andere Browser zeigen drei Zeilen.
                    className={`${FELD} field-sizing-content min-h-24 py-3 sm:col-span-2`}
                  />
                  {zusatz?.(eintrag, (teil) => aendern(index, teil))}
                </div>
              </div>
              <div className="mt-1 flex justify-end gap-1">
                <button type="button" onClick={() => verschieben(index, -1)} disabled={index === 0} className={ICON_BUTTON} aria-label={`${nr} nach oben`}>
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" onClick={() => verschieben(index, 1)} disabled={index === eintraege.length - 1} className={ICON_BUTTON} aria-label={`${nr} nach unten`}>
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(eintraege.filter((_, i) => i !== index))}
                  className="inline-flex size-10 items-center justify-center rounded-md text-red-600/80 hover:bg-red-50 hover:text-red-600 sm:size-8"
                  aria-label={`${nr} entfernen`}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <Button type="button" variant="outline" onClick={() => onChange([...eintraege, { icon: "info", titel: "", text: "" }])}>
        <Plus /> {name} hinzufügen
      </Button>
    </div>
  );
}
