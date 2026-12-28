import "server-only";
import { formatDateRangeWithDays, formatZeitraum, zuerichTag } from "@/lib/datum";
import { pbWebsite } from "@/lib/pb";
import type { LagerRecord } from "@/lib/pb-types";
import { siteUrl } from "@/lib/site";
import { telefonAnzeige } from "@/lib/telefon";
import { absaetze, betreffZeile, GRUSS, knopfTeil, mailInhalt, marken, notiz, personenKarten, zeilen, type Mail, type PersonKarte } from "@/features/post/mail";
import { anmeldungPdf } from "./anmeldung-pdf";
import { besonderes } from "./besonderes";
import { alterAm, anrede, istOffen, NIVEAU, pruefen, skitage, SPORT, type Angaben, type Fehler, type Kontakt, type Person } from "./personen";

export const lagerAngaben = (lager: LagerRecord) => ({
  jahr: lager.jahr, titel: "fit&fun Familienlager", zeitraum: formatZeitraum(lager.datum_von, lager.datum_bis),
  von: lager.datum_von.slice(0, 10), bis: lager.datum_bis.slice(0, 10),
});
type Lager = ReturnType<typeof lagerAngaben>;

/** Anmeldefenster und Empfänger. Die übrige Planung (Tarife, Konto) verlässt PocketBase hier nicht. */
export async function anmeldefenster(lager: LagerRecord): Promise<{ ab: string; bis: string; mail_an: string }> {
  const antwort = await pbWebsite(`/api/anmeldung/${lager.id}`);
  if (!antwort.ok) throw new Error(`Anmeldefenster nicht lesbar (${antwort.status})`);
  return antwort.json();
}

export const anmeldungOffen = (lager: LagerRecord, fenster: { ab: string; bis: string }, jetzt = new Date()) =>
  lager.status === "veroeffentlicht" && !!lager.datum_von && !!lager.datum_bis && istOffen(fenster, zuerichTag(jetzt));

const dateiname = (jahr: number, name: string) =>
  `Anmeldung-${jahr}-${name.normalize("NFD").replace(/[^A-Za-z0-9 -]/g, "").trim().replace(/\s+/g, "-") || "Familie"}.pdf`;

const personKarte = (p: Person, lager: Lager): PersonKarte => ({
  name: `${p.vorname} ${p.nachname}`, neben: `${alterAm(p.geburtsdatum, lager.von)} Jahre`,
  spalten: [
    ["kalender", "Im Lager", p.anreise === lager.von && p.abreise === lager.bis ? "Ganze\u00a0Woche" : formatDateRangeWithDays(p.anreise, p.abreise).replace(/ (?!Sa|So|Mo|Di|Mi|Do|Fr)/g, "\u00a0")],
    ["piste", "Auf der Piste", p.sport ? `${SPORT[p.sport]}${p.niveau ? `, ${NIVEAU[p.niveau].toLowerCase()}` : ""}` : "–"],
    ["skipass", "Skipass", skitage(p) ? `${skitage(p)}\u00a0${skitage(p) === 1 ? "Tag" : "Tage"}` : "–"],
  ],
  marken: [p.vegetarisch && "Vegetarisch", p.ausweis && "Mit Ausweis", p.leiter && "Könnte leiten"].filter((m) => m !== false),
  achtung: p.allergien && `Allergie: ${p.allergien}`,
});

function mails(angaben: Angaben, lager: Lager, mailAn: string): Mail[] {
  const { kontakt, personen, bemerkung } = angaben;
  const n = personen.length, name = `${kontakt.vorname} ${kontakt.nachname}`, anzahl = `${n} ${n === 1 ? "Person" : "Personen"}`;
  const karten = personenKarten(anzahl, personen.map((p) => personKarte(p, lager)));
  const pdf = dateiname(lager.jahr, kontakt.nachname);
  const familie: Mail = {
    an: kontakt.email, pdf, betreff: betreffZeile(`Anmeldung eingegangen: Lager ${lager.jahr}`),
    ...mailInhalt({
      zeitraum: lager.zeitraum, symbol: "eingang", titel: "Anmeldung eingegangen", vorschau: `${anzahl}, ${lager.zeitraum}`,
      inhalt: absaetze(`Hoi ${anrede(kontakt, n)}`, "Die Anmeldung ist eingegangen. Die definitive Bestätigung folgt in einer eigenen Mail. Stimmt etwas nicht, genügt eine Antwort auf diese Mail."),
      teile: [karten, ...(bemerkung ? [notiz("Bemerkung", bemerkung)] : [])],
      gruss: GRUSS,
    }),
  };
  if (!mailAn) return [familie];
  const achtung = besonderes(personen, lager), telefon = telefonAnzeige(kontakt.telefon);
  // Mit Vornamen angesprochen wird nur, wer allein kommt. Sonst steht die ganze Familie oben.
  const wer = n === 1 ? name : anrede(kontakt, n);
  return [familie, {
    an: mailAn, antwort_an: kontakt.email, pdf, betreff: betreffZeile(`Anmeldung ${lager.jahr}: ${wer}, ${anzahl}`),
    ...mailInhalt({
      zeitraum: lager.zeitraum, titel: wer, vorschau: [personen.map((p) => p.vorname).join(", "), ...achtung].join(", "),
      inhalt: n === 1 ? "" : absaetze(new Intl.ListFormat("de-CH").format(personen.map((p) => `${p.vorname}${p.nachname === kontakt.nachname ? "" : ` ${p.nachname}`}`))),
      teile: [
        ...(achtung.length ? [marken(achtung.map((text) => ({ text: text.replace(/^1 (.)/, (_, z: string) => z.toUpperCase()), warnen: text.includes("Allergie") })))] : []),
        // Die Kennung setzt anmeldung.pb.js ein, sie entsteht erst beim Speichern.
        knopfTeil("Prüfen und bestätigen", `${siteUrl()}/admin/anmeldungen/__ID__`),
        ...(bemerkung ? [notiz("Bemerkung", bemerkung)] : []),
        karten,
        zeilen(`Kontakt: ${name}`, [
          { symbol: "telefon", text: telefon, url: `tel:${telefon.replace(/\s/g, "")}` }, { symbol: "mail", text: kontakt.email, url: `mailto:${kontakt.email}` },
          { symbol: "ort", text: `${kontakt.strasse}, ${kontakt.plz} ${kontakt.ort}` },
        ]),
      ],
    }),
  }];
}

const pdfAus = (angaben: Angaben, lager: Lager, eingang: Date) =>
  anmeldungPdf({ lager, ...angaben, kontakt: { ...angaben.kontakt, telefon: telefonAnzeige(angaben.kontakt.telefon) }, eingang });

function paket(daten: object, pdf: Buffer | null, name: string): FormData {
  const form = new FormData();
  form.set("daten", JSON.stringify(daten));
  if (pdf) form.set("pdf", new Blob([new Uint8Array(pdf)], { type: "application/pdf" }), name);
  return form;
}

export type Annahme = { ok: true; id: string } | { ok: false; grund: "angaben"; fehler: Fehler } | { ok: false; grund: "schon-gesendet" };

/** Prüfen, PDF erzeugen und mit den Mails zusammen speichern. Wirft, wenn PocketBase nicht antwortet. */
export async function anmeldungSpeichern({ lager: record, roh, schluessel, quelle, mailAn, notiz = "" }: {
  lager: LagerRecord; roh: unknown; schluessel: string; quelle: "formular" | "cockpit"; mailAn: string; notiz?: string;
}): Promise<Annahme> {
  const lager = lagerAngaben(record);
  const { angaben, fehler } = pruefen(roh, lager, zuerichTag());
  if (Object.keys(fehler).length) return { ok: false, grund: "angaben", fehler };
  const pdf = await pdfAus(angaben, lager, new Date());
  const antwort = await pbWebsite("/api/anmeldung", {
    method: "POST",
    // Von Hand Erfasstes hat die Lagerleitung schon, und die Familie erwartet keine Mail.
    body: paket({ ...angaben, lager: record.id, schluessel, quelle, notiz, post: quelle === "formular" ? mails(angaben, lager, mailAn) : [] },
      pdf, dateiname(lager.jahr, angaben.kontakt.nachname)),
  });
  if (antwort.status === 409) return { ok: false, grund: "schon-gesendet" };
  if (!antwort.ok) throw new Error(`Anmeldung nicht gespeichert (${antwort.status}): ${await antwort.text()}`);
  return { ok: true, id: ((await antwort.json()) as { id: string }).id };
}

export type Korrektur = { ok: true } | { ok: false; grund: "angaben"; fehler: Fehler } | { ok: false; grund: "veraltet" };

/** Korrektur aus dem Cockpit: neue Fassung des PDFs, das Original bleibt gespeichert. */
export async function anmeldungAendern({ id, lager: record, roh, stand, eingang, notiz, status }: {
  id: string; lager: LagerRecord; roh: unknown; stand: string; eingang: string; notiz: string; status: "angemeldet" | "storniert";
}): Promise<Korrektur> {
  const lager = lagerAngaben(record);
  const { angaben, fehler } = pruefen(roh, lager, zuerichTag());
  if (Object.keys(fehler).length) return { ok: false, grund: "angaben", fehler };
  const pdf = await pdfAus(angaben, lager, new Date(eingang));
  const antwort = await pbWebsite(`/api/anmeldung/${id}`, {
    method: "PUT", body: paket({ ...angaben, notiz, status, stand }, pdf, dateiname(lager.jahr, angaben.kontakt.nachname)),
  });
  if (antwort.status === 409) return { ok: false, grund: "veraltet" };
  if (!antwort.ok) throw new Error(`Anmeldung nicht geändert (${antwort.status}): ${await antwort.text()}`);
  return { ok: true };
}

/** Definitive Zusage: Andreas hat geprüft, die Familie ist dabei. */
export async function anmeldungBestaetigen(record: LagerRecord, { id, kontakt, personen }: { id: string; kontakt: Kontakt; personen: Person[] }): Promise<boolean> {
  const lager = lagerAngaben(record), n = personen.length;
  const mail: Mail = {
    an: kontakt.email, betreff: betreffZeile(`Bestätigt: Lager ${lager.jahr}`),
    ...mailInhalt({
      zeitraum: lager.zeitraum, symbol: "fertig", titel: n === 1 ? "Du bist dabei" : "Ihr seid dabei", vorschau: `Die Anmeldung ist bestätigt. ${lager.zeitraum}`,
      inhalt: absaetze(`Hoi ${anrede(kontakt, n)}`, "Die Anmeldung ist bestätigt."),
      teile: [personenKarten(`${n} ${n === 1 ? "Person" : "Personen"}`, personen.map((p) => personKarte(p, lager))), knopfTeil(`Zum Lager ${lager.jahr}`, `${siteUrl()}/lager/${lager.jahr}`)],
      gruss: GRUSS,
    }),
  };
  const antwort = await pbWebsite(`/api/anmeldung/${id}/bestaetigen`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mail }) });
  if (!antwort.ok && antwort.status !== 409) throw new Error(`Anmeldung nicht bestätigt (${antwort.status}): ${await antwort.text()}`);
  return antwort.ok;
}
