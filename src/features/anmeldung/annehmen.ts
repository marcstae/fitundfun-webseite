import "server-only";
import { formatDateRangeWithDays, formatZeitraum, zuerichTag } from "@/lib/datum";
import { pbWebsite } from "@/lib/pb";
import type { LagerRecord } from "@/lib/pb-types";
import { siteUrl } from "@/lib/site";
import { telefonAnzeige } from "@/lib/telefon";
import { absaetze, betreffZeile, GRUSS, mailInhalt, type Mail } from "@/features/post/mail";
import { anmeldungPdf } from "./anmeldung-pdf";
import { besonderes } from "./besonderes";
import { alterAm, istOffen, NIVEAU, pruefen, skitage, SPORT, type Angaben, type Fehler, type Person } from "./personen";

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

function personZeile(p: Person, lager: Lager): [string, string] {
  const teile = [
    `${alterAm(p.geburtsdatum, lager.von)} Jahre`,
    p.anreise === lager.von && p.abreise === lager.bis ? "" : formatDateRangeWithDays(p.anreise, p.abreise),
    p.sport ? `${SPORT[p.sport]}${p.niveau ? ` ${NIVEAU[p.niveau].toLowerCase()}` : ""}` : "",
    skitage(p) ? `Skipass ${skitage(p)}\u00a0${skitage(p) === 1 ? "Tag" : "Tage"}` : "ohne Skipass",
  ];
  return [`${p.vorname} ${p.nachname}`, teile.filter(Boolean).join(", ")];
}

function mails(angaben: Angaben, lager: Lager, mailAn: string): Mail[] {
  const { kontakt, personen, bemerkung } = angaben;
  const n = personen.length, eine = n === 1, name = `${kontakt.vorname} ${kontakt.nachname}`;
  const liste = personen.map((p) => personZeile(p, lager));
  const pdf = dateiname(lager.jahr, kontakt.nachname);
  const familie: Mail = {
    an: kontakt.email, pdf, betreff: betreffZeile(`Anmeldung fürs Lager ${lager.jahr}`),
    ...mailInhalt({
      zeitraum: lager.zeitraum, titel: `${eine ? "Deine" : "Eure"} Anmeldung ist da`,
      inhalt: absaetze(`Hoi ${kontakt.vorname}`, `Danke, wir freuen uns auf ${eine ? "dich" : "euch"}. Stimmt etwas nicht, antworte einfach auf diese Mail.`),
      gruss: GRUSS,
      fakten: [...liste, ...(bemerkung ? [["Bemerkung", bemerkung] as [string, string]] : [])],
    }),
  };
  if (!mailAn) return [familie];
  const achtung = besonderes(personen, lager);
  const allergien = personen.filter((p) => p.allergien).map((p) => `${p.vorname}: ${p.allergien}`);
  return [familie, {
    an: mailAn, antwort_an: kontakt.email, pdf, betreff: betreffZeile(`Anmeldung ${lager.jahr}: ${name}, ${n} ${eine ? "Person" : "Personen"}`),
    ...mailInhalt({
      zeitraum: lager.zeitraum, titel: `${name}, ${n} ${eine ? "Person" : "Personen"}`, inhalt: "",
      fakten: ([
        ["Beachten", achtung.join("\n")], ...liste, ["Allergien", allergien.join("\n")], ["Bemerkung", bemerkung],
        ["Kontakt", `${telefonAnzeige(kontakt.telefon)}\n${kontakt.email}\n${kontakt.strasse}, ${kontakt.plz} ${kontakt.ort}`],
      ] as [string, string][]).filter(([, wert]) => wert),
      knopf: { text: "Alle Anmeldungen", url: `${siteUrl()}/admin/anmeldungen` },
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
