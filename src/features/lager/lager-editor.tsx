"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EditableDokumentList } from "@/features/dokumente/dokument-editor";
import { BILDFORMATE } from "@/components/edit/dropzone";
import { MinimalEditor } from "@/components/edit/minimal-editor";
import { DirtySaveBar, useFormular, useLeaveGuard, useSaveAction } from "@/components/edit/save-dialog";
import { cockpit, geaendert } from "@/lib/cockpit";
import { sanitizeRichText } from "@/lib/sanitize";
import { isoToDateInput, lagerzeitFehler } from "@/lib/datum";
import { isValidHttpUrl } from "@/lib/url";
import type { Archivfoto, DokumentRecord, FotoalbumRecord, LagerPublikationsstatus, LagerRecord } from "@/lib/pb-types";
import { hatFotoarchiv } from "./auswahl";
import { Fotogalerie } from "./fotogalerie";

interface LoadedData {
  lager: LagerRecord;
  dokumente: DokumentRecord[];
  fotoalbum: FotoalbumRecord | null;
  fotos: Archivfoto[];
}

/** Felder des Formulars, so wie sie in den Eingaben stehen. */
function formularAus(lager: LagerRecord, fotoUrl: string) {
  return {
    jahr: String(lager.jahr),
    titel: lager.titel || "",
    von: dateInput(lager.datum_von),
    bis: dateInput(lager.datum_bis),
    beschreibung: sanitizeRichText(lager.beschreibung),
    teilnehmer: lager.teilnehmer ? String(lager.teilnehmer) : "",
    aktivitaeten: (lager.aktivitaeten || []).join("\n"),
    fotoUrl,
    videoUrl: lager.youtube_url || "",
    quelleUrl: lager.quelle_url || "",
    status: (lager.status || "entwurf") as LagerPublikationsstatus,
  };
}
type LagerFormular = ReturnType<typeof formularAus>;

function lagerDaten(f: LagerFormular) {
  return {
    jahr: Number(f.jahr),
    titel: f.titel.trim(),
    datum_von: f.von,
    datum_bis: f.bis,
    beschreibung: sanitizeRichText(f.beschreibung),
    teilnehmer: Number(f.teilnehmer),
    aktivitaeten: f.aktivitaeten.split("\n").map((item) => item.trim()).filter(Boolean),
    youtube_url: f.videoUrl.trim(),
    quelle_url: f.quelleUrl.trim(),
    status: f.status,
  };
}

export function LagerEditor({ initial }: { initial: LoadedData | null }) {
  if (!initial) return <p role="alert">Das Lager konnte nicht geladen werden.</p>;
  return <LagerFormularEditor initial={initial} />;
}

function LagerFormularEditor({ initial }: { initial: LoadedData }) {
  const router = useRouter();
  const [lager, setLager] = React.useState(initial.lager);
  const [fotoUrlVorher, setFotoUrlVorher] = React.useState(initial.fotoalbum?.url || "");
  const id = lager.id;
  const geladen = React.useMemo(() => formularAus(lager, fotoUrlVorher), [lager, fotoUrlVorher]);
  const { wert: formular, setWert: setFormular, dirty, nachSpeichern } = useFormular(geladen);
  const { jahr, titel, von, bis, beschreibung, teilnehmer, aktivitaeten, fotoUrl, videoUrl, quelleUrl, status } = formular;
  const { saving, run } = useSaveAction();

  const change = <K extends keyof LagerFormular>(feld: K, value: LagerFormular[K]) =>
    setFormular((aktuell) => ({
      ...aktuell,
      ...(feld === "jahr" && aktuell.titel === `Lager ${aktuell.jahr}` ? { titel: `Lager ${value}` } : {}),
      [feld]: value,
    }));

  const save = async () => {
    const fehler = lagerzeitFehler(Number(jahr), von, bis, status === "veroeffentlicht");
    if (fehler) {
      toast.error(fehler);
      return;
    }
    if (!titel.trim()) {
      toast.error("Bitte einen Titel eingeben.");
      return;
    }
    if (!Number.isSafeInteger(Number(teilnehmer)) || Number(teilnehmer) < 0) {
      toast.error("Bitte eine ganze Anzahl ab 0 eingeben oder das Feld leer lassen.");
      return;
    }
    if (fotoUrl.trim() && !isValidHttpUrl(fotoUrl.trim())) {
      toast.error("Der Fotoalbum-Link ist ungültig.");
      return;
    }
    if (videoUrl && !isValidHttpUrl(videoUrl)) {
      toast.error("Der Video-Link ist ungültig.");
      return;
    }
    if (quelleUrl && !isValidHttpUrl(quelleUrl)) {
      toast.error("Der Link zur historischen Quelle ist ungültig.");
      return;
    }

    await run(async () => {
      const updated = await cockpit<LagerRecord>(`lager/${id}`, "POST", {
        ...geaendert(lagerDaten(geladen), lagerDaten(formular)),
        vorher: JSON.stringify(lager),
        fotoUrl: fotoUrl.trim(),
        fotoUrlVorher,
      });
      setLager(updated);
      setFotoUrlVorher(fotoUrl.trim());
      nachSpeichern(formular, formularAus(updated, fotoUrl.trim()));
    }, "Speichern fehlgeschlagen — ist das Lagerjahr bereits vorhanden?");
  };

  const remove = async () => {
    const answer = window.prompt(
      `Dieses Lager mit allen zugehörigen Dateien endgültig löschen? Zum Bestätigen ${lager.jahr} eingeben:`
    );
    if (answer !== String(lager.jahr)) return;
    try {
      await cockpit(`lager/${id}`, "DELETE");
      toast.success("Lager gelöscht");
      router.replace("/admin/lager");
      router.refresh();
    } catch {
      toast.error("Das Lager konnte nicht gelöscht werden.");
    }
  };

  const previewHref = `/lager/${lager.jahr}${lager.status === "entwurf" ? "?vorschau=1" : ""}`;

  return (
    <div className="pb-4">
      <Link href="/admin/lager" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Alle Lager
      </Link>

      <div className="mt-3 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Lager bearbeiten</p>
          <h1 className="camp-display mt-2 wrap-anywhere text-3xl text-ink sm:text-5xl">{lager.titel || `Lager ${lager.jahr}`}</h1>
          <p className="mt-2 text-sm font-semibold text-muted">{statusText(lager.status)}</p>
          {dirty && <p className="mt-1 text-sm text-muted">Die Vorschau zeigt den gespeicherten Stand von {lager.jahr}.</p>}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link href={previewHref} target="_blank" title="Vorschau des gespeicherten Stands" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-ink/10 bg-white px-4 text-sm font-bold text-ink hover:bg-sand">
            <Eye className="size-4" /> Vorschau
          </Link>
          <Button onClick={save} disabled={saving || !dirty} className="h-11">
            <Save className="size-4" /> {saving ? "Speichert…" : dirty ? "Speichern" : "Gespeichert"}
          </Button>
        </div>
      </div>

      <div className="mt-6 space-y-5 sm:mt-8 sm:space-y-6">
        <Section title="Veröffentlichung" description="Entwürfe sind nur im Cockpit sichtbar. Veröffentlicht erscheint das Lager auf der Website.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status" htmlFor="lager-status">
              <select id="lager-status" value={status} onChange={(event) => change("status", event.target.value as LagerPublikationsstatus)} className="flex h-12 w-full rounded-xl border border-ink/15 bg-white px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30">
                <option value="entwurf">Entwurf</option>
                <option value="veroeffentlicht">Veröffentlicht</option>
                <option value="archiviert">Archiviert</option>
              </select>
            </Field>
            <div className="rounded-xl bg-sand p-4 text-sm font-semibold leading-relaxed text-muted">
              {status !== lager.status && <strong className="block">Nach dem Speichern</strong>}
              {status === "entwurf"
                ? "Du kannst alle Inhalte vorbereiten und über «Vorschau» kontrollieren."
                : status === "veroeffentlicht"
                  ? "Dieses Lager erscheint als aktuelles Lager. Ein anderes veröffentlichtes Lager wird automatisch archiviert."
                  : "Dieses Lager erscheint unter den früheren Lagerjahren."}
            </div>
          </div>
        </Section>

        <Section title="Dokumente" description="Hochladen, ersetzen und sortieren wird sofort gespeichert. «Link kopieren» liefert einen Link für Mails, der auch nach einer neuen Fassung gültig bleibt.">
          <EditableDokumentList lagerId={id} existing={initial.dokumente} />
        </Section>

        <Section title="Grunddaten" description="Diese Angaben erscheinen auf der Lagerseite. Änderungen hier mit «Speichern» sichern.">
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            <Field label="Jahr" htmlFor="lager-jahr">
              <Input id="lager-jahr" type="number" min={1900} max={2100} inputMode="numeric" value={jahr} onChange={(event) => change("jahr", event.target.value)} />
            </Field>
            <Field label="Titel" htmlFor="lager-titel">
              <Input id="lager-titel" value={titel} onChange={(event) => change("titel", event.target.value)} aria-describedby="lager-titel-hilfe" />
              <p id="lager-titel-hilfe" className="text-xs text-muted">Eigene Titel erscheinen unter dem Lagerpass und im Browser-Tab. Der Standardtitel «Lager {jahr}» folgt dem Jahr.</p>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Startdatum" htmlFor="lager-von">
              <Input id="lager-von" type="date" value={von} onChange={(event) => change("von", event.target.value)} />
            </Field>
            <Field label="Enddatum" htmlFor="lager-bis">
              <Input id="lager-bis" type="date" value={bis} onChange={(event) => change("bis", event.target.value)} />
            </Field>
          </div>
          <Field label="Beschreibung">
            <MinimalEditor label="Beschreibung" value={beschreibung} onChange={(value) => change("beschreibung", value)} placeholder="Das Wichtigste zum Lager…" />
          </Field>
          <Field label="Anzahl Teilnehmende (leer oder 0 für keine Angabe)" htmlFor="lager-teilnehmer">
            <Input id="lager-teilnehmer" type="number" inputMode="numeric" min="0" className="max-w-xs" value={teilnehmer} onChange={(event) => change("teilnehmer", event.target.value)} />
          </Field>
          <Field label="Aktivitäten (eine pro Zeile)" htmlFor="lager-aktivitaeten">
            <textarea id="lager-aktivitaeten" value={aktivitaeten} onChange={(event) => change("aktivitaeten", event.target.value)} rows={6} className="w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30" placeholder={'Skifahren\nSnowboarden\nSpieleabend'} />
          </Field>
        </Section>

        <Section title="Fotos und Video" description="Das Fotoalbum ist durch das Lagerpasswort geschützt. Video-Links sind öffentlich.">
          <Field label="Fotoalbum (Immich-Share-Link mit Upload)" htmlFor="lager-fotos">
            <Input id="lager-fotos" type="url" inputMode="url" value={fotoUrl} onChange={(event) => change("fotoUrl", event.target.value)} placeholder="https://…/share/…" />
          </Field>
          <Field label="Video-Link (YouTube)" htmlFor="lager-video">
            <Input id="lager-video" type="url" inputMode="url" value={videoUrl} onChange={(event) => change("videoUrl", event.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
          </Field>
          <Field label="Link zur alten Lagerseite (optional)" htmlFor="lager-quelle">
            <Input id="lager-quelle" type="url" inputMode="url" value={quelleUrl} onChange={(event) => change("quelleUrl", event.target.value)} placeholder="https://…" />
            {quelleUrl.startsWith("https://fitundfun.jimdofree.com/") && <p className="text-xs text-muted">Der Jimdo-Link bleibt als Quelle im Cockpit.</p>}
          </Field>
        </Section>

        {hatFotoarchiv(lager) && (!fotoUrlVorher || initial.fotos.length > 0) && (
          <Section title="Archivfotos" description="Nur mit Lagerpasswort sichtbar. Fotos werden sofort gespeichert. Zum Löschen das Foto öffnen.">
            <Fotoverwaltung lager={lager} fotos={initial.fotos} />
          </Section>
        )}

        <section className="rounded-[1.5rem] border border-red-200 bg-red-50 p-5 sm:p-8">
          <h2 className="font-display text-xl text-red-900">Lager löschen</h2>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-relaxed text-red-800">
            Normalerweise genügt der Status «Archiviert». Löschen entfernt auch alle Dokumente{initial.fotos.length > 0 && ", Archivfotos"} und den Fotoalbum-Link dieses Lagers endgültig.
          </p>
          <Button type="button" variant="outline" onClick={remove} className="mt-5 border-red-300 text-red-700 hover:bg-red-100">
            <Trash2 className="size-4" /> Lager endgültig löschen
          </Button>
        </section>
      </div>

      <DirtySaveBar dirty={dirty} saving={saving} onSave={save} />
    </div>
  );
}

function Fotoverwaltung({ lager, fotos }: { lager: LagerRecord; fotos: Archivfoto[] }) {
  const router = useRouter();
  const { saving, run } = useSaveAction();
  const [fortschritt, setFortschritt] = React.useState("");
  useLeaveGuard(!!fortschritt);
  const hochladen = async (dateien: File[]) => {
    if (!dateien.length) return;
    const ungueltig = dateien.find((f) => !BILDFORMATE.split(",").includes(f.type) || f.size > 5 * 1024 * 1024);
    if (ungueltig) {
      toast.error(`${ungueltig.name} kann nicht hochgeladen werden. Bitte JPEG, PNG oder WebP bis 5 MB wählen.`);
      return;
    }
    let fertig = 0;
    const ok = await run(async () => {
      for (const datei of dateien) {
        setFortschritt(`Lade Foto ${fertig + 1} von ${dateien.length}…`);
        const bild = await createImageBitmap(datei);
        bild.close();
        const form = new FormData();
        form.set("lager", lager.id);
        form.set("bild", datei);
        await cockpit("archivfotos", "POST", form);
        fertig++;
      }
    }, "Das Foto konnte nicht gespeichert werden.", dateien.length === 1 ? "Foto hinzugefügt" : "Fotos hinzugefügt");
    setFortschritt("");
    if (!ok) {
      if (dateien.length > 1) toast.error(`${fertig} von ${dateien.length} Fotos bestätigt. Bitte vor dem nächsten Upload die Galerie prüfen.`);
      router.refresh();
    }
  };
  const loeschen = async (id: string) => {
    if (saving || !window.confirm(`Dieses Foto aus dem Lager ${lager.jahr} endgültig löschen?`)) return false;
    return run(() => cockpit(`archivfotos/${id}`, "DELETE"), "Löschen fehlgeschlagen.", "Foto gelöscht");
  };
  return (
    <div className="space-y-4">
      <Label htmlFor="archivfotos">Fotos hinzufügen (JPEG, PNG oder WebP bis 5 MB pro Bild)</Label>
      <input id="archivfotos" type="file" multiple accept={BILDFORMATE} disabled={saving}
        className="block w-full truncate text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-xl file:bg-accent file:px-4 file:font-bold file:text-white"
        onChange={(e) => {
          void hochladen(Array.from(e.target.files ?? []));
          e.target.value = "";
        }} />
      <p role="status" className="text-sm text-muted">{fortschritt || `${fotos.length} ${fotos.length === 1 ? "Foto" : "Fotos"}`}</p>
      <Fotogalerie fotos={fotos} jahr={lager.jahr} loeschen={loeschen} />
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-8">
      <h2 className="font-display text-2xl text-ink">{title}</h2>
      <p className="mt-2 max-w-3xl text-sm font-semibold leading-relaxed text-muted">{description}</p>
      <div className="mt-6 space-y-5">{children}</div>
    </section>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function dateInput(value: string) {
  if (!value) return "";
  try {
    return isoToDateInput(value);
  } catch {
    return "";
  }
}

function statusText(status: LagerPublikationsstatus) {
  if (status === "entwurf") return "Entwurf – nur im Admin-Cockpit sichtbar";
  if (status === "archiviert") return "Archiviert – unter früheren Lagern sichtbar";
  return "Veröffentlicht – als aktuelles Lager sichtbar";
}
