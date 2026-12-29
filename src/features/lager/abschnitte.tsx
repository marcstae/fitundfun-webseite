"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAbschnitt } from "@/components/edit/abschnitt";
import { BILDFORMATE } from "@/components/edit/dropzone";
import { useLeaveGuard, useSaveAction } from "@/components/edit/save-dialog";
import { verlassenErlaubt } from "@/components/edit/leave-guard";
import { MinimalEditor } from "@/components/edit/minimal-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cockpit, geaendert } from "@/lib/cockpit";
import { formatZeitraum, isoToDateInput, lagerzeitFehler } from "@/lib/datum";
import type { Archivfoto, LagerPublikationsstatus, LagerRecord } from "@/lib/pb-types";
import { sanitizeRichText } from "@/lib/sanitize";
import { isValidHttpUrl } from "@/lib/url";
import { Fotogalerie } from "./fotogalerie";

interface Props { lager: LagerRecord; /** Link zum Fotoalbum, leer ohne. */ fotoUrl: string; schliessen: () => void }

/**
 * Nur die geänderten Felder eines Abschnitts schicken, mit dem Stand beim Öffnen. PocketBase lehnt ab (409), wenn dieselben
 * Felder inzwischen anders lauten. Status und Fotoalbum prüft es immer mit: Dafür gilt der Stand, den die Seite gerade zeigt.
 */
const lagerSpeichern = (jetzt: Pick<Props, "lager" | "fotoUrl">, start: LagerRecord, daten: Partial<LagerRecord> & { /** Beim Veröffentlichen: welches Lager dabei ins Archiv kommt. */ verdraengt?: string }, fotoUrl = jetzt.fotoUrl) =>
  cockpit<LagerRecord>(`lager/${start.id}`, "POST", { ...daten, vorher: JSON.stringify({ ...start, status: jetzt.lager.status }), fotoUrl, fotoUrlVorher: jetzt.fotoUrl });

const tag = (wert: string) => (wert ? isoToDateInput(wert) : "");

export function DatumFormular({ lager, fotoUrl, schliessen }: Props) {
  const [start] = React.useState(lager);
  const daten = (f: ReturnType<typeof formular>) => ({
    jahr: Number(f.jahr), titel: f.titel.trim(), datum_von: f.von, datum_bis: f.bis, beschreibung: sanitizeRichText(f.beschreibung),
    teilnehmer: Number(f.teilnehmer), aktivitaeten: f.aktivitaeten.split("\n").map((a) => a.trim()).filter(Boolean),
  });
  const formular = (l: LagerRecord) => ({
    jahr: String(l.jahr), titel: l.titel || "", von: tag(l.datum_von), bis: tag(l.datum_bis), beschreibung: sanitizeRichText(l.beschreibung),
    teilnehmer: l.teilnehmer ? String(l.teilnehmer) : "", aktivitaeten: (l.aktivitaeten || []).join("\n"),
  });
  const { wert: f, setze, sichern, saving, fuss } = useAbschnitt(formular(start), schliessen);

  const save = () => {
    const fehler = lagerzeitFehler(Number(f.jahr), f.von, f.bis, lager.status === "veroeffentlicht")
      ?? (!f.titel.trim() ? "Bitte einen Titel eingeben." : !Number.isSafeInteger(Number(f.teilnehmer)) || Number(f.teilnehmer) < 0 ? "Bitte eine ganze Anzahl ab 0 eingeben oder das Feld leer lassen." : null);
    void sichern(fehler, () => lagerSpeichern({ lager, fotoUrl }, start, geaendert<Partial<LagerRecord>>(daten(formular(start)), daten(f))), "Speichern fehlgeschlagen. Gibt es das Lagerjahr schon?");
  };
  return (
    <div className="space-y-5" inert={saving}>
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr_1fr]">
        <Field label="Jahr" htmlFor="lager-jahr">
          {/* Der Standardtitel folgt dem Jahr. */}
          <Input id="lager-jahr" type="number" min={1900} max={2100} inputMode="numeric" value={f.jahr} onChange={(e) => setze({ jahr: e.target.value, ...(f.titel === `Lager ${f.jahr}` ? { titel: `Lager ${e.target.value}` } : {}) })} />
        </Field>
        <Field label="Startdatum" htmlFor="lager-von"><Input id="lager-von" type="date" value={f.von} onChange={(e) => setze({ von: e.target.value })} /></Field>
        <Field label="Enddatum" htmlFor="lager-bis"><Input id="lager-bis" type="date" value={f.bis} onChange={(e) => setze({ bis: e.target.value })} /></Field>
      </div>
      <Field label="Titel" htmlFor="lager-titel">
        <Input id="lager-titel" value={f.titel} onChange={(e) => setze({ titel: e.target.value })} aria-describedby="lager-titel-hilfe" />
        <p id="lager-titel-hilfe" className="text-xs text-muted">Eigene Titel erscheinen unter dem Lagerpass und im Browser-Tab.</p>
      </Field>
      <Field label="Beschreibung"><MinimalEditor label="Beschreibung" value={f.beschreibung} onChange={(beschreibung) => setze({ beschreibung })} placeholder="Das Wichtigste zum Lager…" /></Field>
      <Field label="Anzahl Teilnehmende (leer oder 0 für keine Angabe)" htmlFor="lager-teilnehmer">
        <Input id="lager-teilnehmer" type="number" inputMode="numeric" min="0" className="max-w-xs" value={f.teilnehmer} onChange={(e) => setze({ teilnehmer: e.target.value })} />
      </Field>
      <Field label="Aktivitäten (eine pro Zeile)" htmlFor="lager-aktivitaeten">
        <textarea id="lager-aktivitaeten" value={f.aktivitaeten} onChange={(e) => setze({ aktivitaeten: e.target.value })} rows={6} className="w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30" placeholder={"Skifahren\nSnowboarden\nSpieleabend"} />
      </Field>
      {fuss(save)}
    </div>
  );
}

export function FotosFormular({ lager, fotoUrl, schliessen, archivfotos }: Props & { /** Nur alte Lager ohne Immich-Album (auswahl.ts), sonst null. */ archivfotos: Archivfoto[] | null }) {
  // Auch den Link vom Öffnen festhalten: Lädt die Seite inzwischen neu, überschriebe ein alter Link sonst still den neuen.
  const [start] = React.useState(lager), [startUrl] = React.useState(fotoUrl);
  const { wert: f, setze, sichern, saving, fuss } = useAbschnitt({ foto: startUrl, video: lager.youtube_url || "", quelle: lager.quelle_url || "" }, schliessen);
  const save = () => {
    const falsch = ([[f.foto, "Der Fotoalbum-Link ist ungültig."], [f.video, "Der Video-Link ist ungültig."], [f.quelle, "Der Link zur alten Lagerseite ist ungültig."]] as const).find(([url]) => url.trim() && !isValidHttpUrl(url.trim()));
    void sichern(falsch?.[1], () => lagerSpeichern({ lager, fotoUrl: startUrl }, start, geaendert<Partial<LagerRecord>>({ youtube_url: start.youtube_url || "", quelle_url: start.quelle_url || "" }, { youtube_url: f.video.trim(), quelle_url: f.quelle.trim() }), f.foto.trim()));
  };
  return (
    <div className="space-y-5" inert={saving}>
      <Field label="Fotoalbum, nur mit Lagerpasswort (Immich-Link mit Upload)" htmlFor="lager-fotos">
        <Input id="lager-fotos" type="url" inputMode="url" value={f.foto} onChange={(e) => setze({ foto: e.target.value })} placeholder="https://…/share/…" />
      </Field>
      <Field label="Video, öffentlich (YouTube)" htmlFor="lager-video">
        <Input id="lager-video" type="url" inputMode="url" value={f.video} onChange={(e) => setze({ video: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />
      </Field>
      <Field label="Link zur alten Lagerseite (optional)" htmlFor="lager-quelle">
        <Input id="lager-quelle" type="url" inputMode="url" value={f.quelle} onChange={(e) => setze({ quelle: e.target.value })} placeholder="https://…" />
        {f.quelle.startsWith("https://fitundfun.jimdofree.com/") && <p className="text-xs text-muted">Der Jimdo-Link bleibt als Quelle im Cockpit.</p>}
      </Field>
      {fuss(save)}
      {archivfotos ? (
        <div className="border-t border-ink/[0.07] pt-5">
          <p className="mb-4 text-sm text-muted">Archivfotos sind nur mit Lagerpasswort sichtbar und werden sofort gespeichert. Zum Löschen das Foto öffnen.</p>
          <Fotoverwaltung lager={lager} fotos={archivfotos} />
        </div>
      ) : null}
    </div>
  );
}

/** Statt eines Auswahlfelds: Jeder Knopf sagt, was passiert, und fragt vorher nach. */
export function Veroeffentlichung({ lager, fotoUrl, aktuelles, heute, ohneDokumente }: Omit<Props, "schliessen"> & { /** Das Lager, das dabei ins Archiv käme. */ aktuelles: LagerRecord | null; heute: string; ohneDokumente: boolean }) {
  const { saving, run } = useSaveAction();
  const setzen = (status: LagerPublikationsstatus, frage: string) => {
    const fehler = status === "veroeffentlicht" && lagerzeitFehler(lager.jahr, tag(lager.datum_von), tag(lager.datum_bis), true);
    if (fehler) return void toast.error(fehler);
    if (!verlassenErlaubt() || !window.confirm(frage)) return;
    void run(async () => { await lagerSpeichern({ lager, fotoUrl }, lager, { status, verdraengt: aktuelles?.id ?? "" }); }, "Das hat nicht geklappt. Bitte die Seite neu laden.", { entwurf: "Wieder im Entwurf", veroeffentlicht: `Lager ${lager.jahr} ist veröffentlicht ✓`, archiviert: "Im Archiv ✓" }[status]);
  };
  const verdraengt = !aktuelles ? "" : tag(aktuelles.datum_bis) < heute ? `\n\nDas Lager ${aktuelles.jahr} kommt dabei ins Archiv.`
    : `\n\nAchtung: Das Lager ${aktuelles.jahr} ist noch nicht vorbei (${formatZeitraum(aktuelles.datum_von, aktuelles.datum_bis)}). Es kommt sofort ins Archiv, eine offene Online-Anmeldung schliesst. Soll es ein Entwurf bleiben, dort zuerst «Zurück in den Entwurf» wählen.`;
  const leer = ohneDokumente ? "\n\nEs hat noch keine Dokumente." : "";
  const veroeffentlichen = <Button key="v" variant="outline" className="bg-white" disabled={saving} onClick={() => setzen("veroeffentlicht", `Lager ${lager.jahr} veröffentlichen? Alle sehen es dann auf der Website.${leer}${verdraengt}`)}>Lager {lager.jahr} veröffentlichen</Button>;
  const entwurf = <Button key="e" variant="outline" className="bg-white" disabled={saving} onClick={() => setzen("entwurf", `Lager ${lager.jahr} zurück in den Entwurf? Es verschwindet von der Website, auch die Links in schon verschickten Mails führen dann ins Leere. Eine offene Online-Anmeldung schliesst.`)}>Zurück in den Entwurf</Button>;
  const archiv = <Button key="a" variant="outline" className="bg-white" disabled={saving} onClick={() => setzen("archiviert", `Lager ${lager.jahr} ins Archiv verschieben? Es steht dann bei den früheren Lagern. Eine offene Online-Anmeldung schliesst.`)}>Ins Archiv</Button>;
  return <div className="flex flex-wrap gap-2">{{ entwurf: [veroeffentlichen, archiv], veroeffentlicht: [archiv, entwurf], archiviert: [veroeffentlichen, entwurf] }[lager.status]}</div>;
}

export function LagerLoeschen({ lager, mitFotos }: { lager: LagerRecord; mitFotos: boolean }) {
  const router = useRouter();
  const loeschen = async () => {
    if (!verlassenErlaubt()) return;
    if (window.prompt(`Dieses Lager mit allen zugehörigen Dateien endgültig löschen? Zum Bestätigen ${lager.jahr} eingeben:`) !== String(lager.jahr)) return;
    try {
      await cockpit(`lager/${lager.id}`, "DELETE");
      toast.success("Lager gelöscht");
      router.replace("/admin/lager");
      router.refresh();
    } catch {
      toast.error("Das Lager konnte nicht gelöscht werden. Lager mit Anmeldungen oder Rechnungen bleiben erhalten.");
    }
  };
  return (
    <section className="mt-8 rounded-[1.5rem] border border-red-200 bg-red-50 p-5 sm:p-7">
      <h2 className="font-display text-xl text-red-900">Lager löschen</h2>
      <p className="mt-2 max-w-2xl text-sm font-semibold leading-relaxed text-red-800">
        Normalerweise genügt «Ins Archiv». Löschen entfernt auch alle Dokumente{mitFotos && ", Archivfotos"} und den Link zum Fotoalbum endgültig.
      </p>
      <Button variant="outline" onClick={loeschen} className="mt-5 border-red-300 text-red-700 hover:bg-red-100"><Trash2 /> Lager endgültig löschen</Button>
    </section>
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

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
