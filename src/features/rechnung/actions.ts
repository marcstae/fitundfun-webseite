"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { lagerAngaben } from "@/features/anmeldung/annehmen";
import { anrede } from "@/features/anmeldung/personen";
import { anmeldungenListe, anmeldungLaden } from "@/features/anmeldung/queries";
import { requireEditor } from "@/features/auth/admin-auth";
import { planungLaden } from "@/features/planung/queries";
import { absaetze, betragFeld, GRUSS, mailInhalt } from "@/features/post/mail";
import { postVersenden } from "@/features/post/versand";
import { formatTag } from "@/lib/datum";
import { pbWebsite } from "@/lib/pb";
import { hindernis, kennungAnmeldung, pdfErzeugen, rechnungLaden, rechnungenListe } from "./queries";
import { adresseAus, franken, rechnungPruefen, summe, vorschlag } from "./rechnen";

export type Antwort = { ok: boolean; meldung: string };
const VERALTET = "Diese Rechnung wurde inzwischen geändert. Bitte die Seite neu laden.";

async function ruf(pfad: string, method: string, daten?: object): Promise<Response> {
  // Die Kennung kommt aus dem Browser und landet in einer Adresse mit dem Schlüssel der Website.
  if (!/^(\/[a-z0-9]{15}(\/(nummer|status))?)?$/.test(pfad)) return new Response(null, { status: 400 });
  return pbWebsite(`/api/rechnung${pfad}`, { method, headers: { "Content-Type": "application/json" }, body: daten && JSON.stringify(daten) });
}
const neuLaden = () => revalidatePath("/admin", "layout");

/** Für jede Anmeldung ohne Rechnung einen Entwurf ausrechnen. Bestehende bleiben, wie sie sind. */
export async function entwuerfeErstellen(lagerId: string): Promise<Antwort> {
  await requireEditor();
  const daten = await planungLaden(lagerId);
  if (!daten?.planung?.tarife) return { ok: false, meldung: "Zuerst die Preise unter «Einrichten» eintragen." };
  if (!daten.planung.zahlbar_bis) return { ok: false, meldung: "Zuerst unter «Einrichten» beim Konto «Rechnungen zahlbar bis» eintragen." };
  const { lager, planung } = daten, tarife = daten.planung.tarife;
  const [anmeldungen, rechnungen] = await Promise.all([anmeldungenListe(lagerId), rechnungenListe(lagerId)]);
  const schon = new Set(rechnungen.filter((r) => r.status !== "storniert").map((r) => r.anmeldung));
  const zeitraum = lagerAngaben(lager);
  const entwuerfe = anmeldungen.filter((a) => a.status === "angemeldet" && !schon.has(a.id)).reverse().map((a) => {
    const { zeilen, zusatz } = vorschlag(a.personen, zeitraum, tarife);
    return { anmeldung: a.id, lager: lagerId, email: a.kontakt.email, an: adresseAus(a.kontakt), zeilen, zusatz, total: summe(zeilen, zusatz), frist: planung!.zahlbar_bis, stand_anmeldung: kennungAnmeldung(a) };
  });
  if (!entwuerfe.length) return { ok: true, meldung: "Alle Anmeldungen haben schon eine Rechnung." };
  const antwort = await ruf("", "POST", { entwuerfe });
  if (!antwort.ok) return { ok: false, meldung: "Die Entwürfe konnten nicht erstellt werden." };
  neuLaden();
  const { neu } = (await antwort.json()) as { neu: number };
  return { ok: true, meldung: neu === 1 ? "1 Entwurf erstellt" : `${neu} Entwürfe erstellt` };
}

export async function speichern(id: string, stand: string, roh: unknown): Promise<Antwort> {
  await requireEditor();
  const daten = rechnungPruefen(roh);
  if (!daten) return { ok: false, meldung: "Bitte die Beträge prüfen." };
  const antwort = await ruf(`/${id}`, "PUT", { stand, ...daten, total: summe(daten.zeilen, daten.zusatz) });
  if (antwort.ok) neuLaden();
  return antwort.ok ? { ok: true, meldung: "Gespeichert ✓" } : { ok: false, meldung: antwort.status === 409 ? VERALTET : "Speichern fehlgeschlagen." };
}

/** Nach einer Korrektur der Anmeldung nochmals aus den Tarifen rechnen. Eigene Änderungen gehen dabei verloren. */
export async function neuBerechnen(id: string): Promise<Antwort> {
  await requireEditor();
  const daten = await rechnungLaden(id);
  const a = daten && (await anmeldungLaden(daten.rechnung.anmeldung));
  if (!daten?.planung?.tarife || !a) return { ok: false, meldung: "Tarife oder Anmeldung fehlen." };
  const { zeilen, zusatz } = vorschlag(a.anmeldung.personen, lagerAngaben(daten.lager), daten.planung.tarife);
  const antwort = await ruf(`/${id}`, "PUT", {
    stand: daten.rechnung.updated, zeilen, zusatz, total: summe(zeilen, zusatz), an: adresseAus(a.anmeldung.kontakt), email: a.anmeldung.kontakt.email,
    stand_anmeldung: kennungAnmeldung(a.anmeldung), ...(daten.rechnung.frist ? {} : { frist: daten.planung.zahlbar_bis }),
  });
  if (antwort.ok) neuLaden();
  return antwort.ok ? { ok: true, meldung: "Neu berechnet" } : { ok: false, meldung: VERALTET };
}

async function eineSenden(id: string, sammel = false): Promise<Antwort> {
  const daten = await rechnungLaden(id);
  if (!daten) return { ok: false, meldung: "Diese Rechnung gibt es nicht mehr." };
  const { rechnung: r, lager, ersetzt } = daten;
  const fehlt = r.status === "entwurf" ? hindernis(r, daten.planung, daten.anmeldung?.status) : "Diese Rechnung ist schon verschickt.";
  if (fehlt) return { ok: false, meldung: fehlt };
  // Einzeln steht der Hinweis neben dem Knopf. Im Sammelversand sähe ihn niemand.
  if (sammel && kennungAnmeldung(daten.anmeldung!) !== r.stand_anmeldung) return { ok: false, meldung: "Die Anmeldung wurde seither geändert." };
  const reserviert = await ruf(`/${id}/nummer`, "POST", { stand: r.updated });
  if (!reserviert.ok) return { ok: false, meldung: VERALTET };
  const { nummer, stand } = (await reserviert.json()) as { nummer: string; stand: string };
  const pdf = await pdfErzeugen(daten, nummer);
  const mail = {
    an: r.email, betreff: `Rechnung fürs Lager ${lager.jahr}`, pdf: `Rechnung-${nummer}.pdf`,
    ...mailInhalt({
      zeitraum: lagerAngaben(lager).zeitraum, titel: `Rechnung fürs Lager ${lager.jahr}`,
      inhalt: absaetze(`Hoi ${anrede(daten.anmeldung!.kontakt, daten.anmeldung!.personen)}`, `Im Anhang ist die Lagerrechnung.${ersetzt ? ` Sie ersetzt die Rechnung ${ersetzt}.` : ""} Stimmt etwas nicht, genügt eine Antwort auf diese Mail.`),
      gruss: GRUSS,
vorschau: `CHF ${franken(r.total)}${r.total > 0 ? `, zahlbar bis ${formatTag(r.frist)}` : ""}`,
      teile: [betragFeld(r.total < 0 ? "Guthaben" : "Zu bezahlen", `CHF ${franken(Math.abs(r.total))}`, [...(r.total > 0 ? [["Zahlbar bis", `${formatTag(r.frist)} ${r.frist.slice(0, 4)}`] as [string, string]] : []), ["Rechnung", nummer]])],
    }),
  };
  const form = new FormData();
  form.set("daten", JSON.stringify({ stand, mail }));
  form.set("pdf", new Blob([new Uint8Array(pdf)], { type: "application/pdf" }), mail.pdf);
  const antwort = await pbWebsite(`/api/rechnung/${id}/senden`, { method: "POST", body: form });
  return antwort.ok ? { ok: true, meldung: `Rechnung ${nummer} wird verschickt` } : { ok: false, meldung: antwort.status === 409 ? VERALTET : "Senden fehlgeschlagen. Es ist nichts hinausgegangen." };
}

export async function senden(id: string): Promise<Antwort> {
  await requireEditor();
  const antwort = await eineSenden(id);
  if (antwort.ok) after(postVersenden);
  neuLaden();
  return antwort;
}

/** Alle Entwürfe, denen nichts fehlt. Die übrigen bleiben liegen und werden gezählt. */
export async function alleSenden(lagerId: string): Promise<Antwort> {
  await requireEditor();
  let gesendet = 0;
  const offen: string[] = [];
  for (const r of (await rechnungenListe(lagerId)).filter((x) => x.status === "entwurf").reverse()) {
    const antwort = await eineSenden(r.id, true);
    if (antwort.ok) gesendet++;
    else offen.push(`${r.an.name}: ${antwort.meldung}`);
  }
  if (gesendet) after(postVersenden);
  neuLaden();
  const text = gesendet === 1 ? "1 Rechnung wird verschickt" : `${gesendet} Rechnungen werden verschickt`;
  return { ok: !offen.length, meldung: offen.length ? `${text}. Nicht verschickt: ${offen.join(" ")}` : text };
}

export async function statusSetzen(id: string, status: "gesendet" | "bezahlt" | "storniert"): Promise<Antwort> {
  await requireEditor();
  const antwort = await ruf(`/${id}/status`, "POST", { status });
  neuLaden();
  return antwort.ok ? { ok: true, meldung: { gesendet: "Wieder offen", bezahlt: "Als bezahlt markiert", storniert: "Storniert" }[status] } : { ok: false, meldung: VERALTET };
}

export async function entwurfLoeschen(id: string): Promise<Antwort> {
  await requireEditor();
  const antwort = await ruf(`/${id}`, "DELETE");
  neuLaden();
  return antwort.ok ? { ok: true, meldung: "Entwurf gelöscht" } : { ok: false, meldung: "Dieser Entwurf lässt sich nicht mehr löschen. Bitte die Seite neu laden." };
}
