"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { lagerAngaben } from "@/features/anmeldung/annehmen";
import { anrede } from "@/features/anmeldung/personen";
import { abgemeldet, requireEditor } from "@/features/auth/admin-auth";
import { absaetze, betragFeld, GRUSS, mailInhalt } from "@/features/post/mail";
import { postVersenden } from "@/features/post/versand";
import { franken } from "@/features/planung/tarife";
import { formatTag } from "@/lib/datum";
import { pbWebsite } from "@/lib/pb";
import { standVon, type Inhalt, type Rechnung } from "./lage";
import { pdfErzeugen, rechnungenLaden, rechnungLaden } from "./queries";
import { rechnungPruefen, summe } from "./rechnen";

export type Antwort = { ok: boolean; meldung: string };
const VERALTET = "Diese Rechnung wurde inzwischen geändert. Bitte die Seite neu laden.";

async function ruf(pfad: string, method: string, daten?: object): Promise<Response> {
  // Die Kennung kommt aus dem Browser und landet in einer Adresse mit dem Schlüssel der Website.
  if (!/^(\/[a-z0-9]{15}(\/(nummer|status|geprueft))?)?$/.test(pfad)) return new Response(null, { status: 400 });
  return pbWebsite(`/api/rechnung${pfad}`, { method, headers: { "Content-Type": "application/json" }, body: daten && JSON.stringify(daten) });
}
const neuLaden = () => revalidatePath("/admin", "layout");

const entwurf = (i: Inhalt) => ({ ...i, total: summe(i.zeilen, i.zusatz), stand_anmeldung: standVon(i) });

/**
 * Entwürfe entstehen und folgen von selbst: mit jeder Zusage ein neuer, nach geänderten Preisen oder Angaben ein
 * frischer Betrag. Was jemand von Hand geändert hat, bleibt stehen. Mehrfach aufgerufen passiert nichts doppelt.
 */
export async function entwuerfeNachfuehren(lagerId: string): Promise<Antwort> {
  await requireEditor();
  const daten = await rechnungenLaden(lagerId);
  if (!daten) return { ok: false, meldung: "Dieses Lager gibt es nicht mehr." };
  const { neu, veraltet, ueberzaehlig } = daten;
  const antworten = [
    ...(neu.length ? [await ruf("", "POST", { entwuerfe: neu.map(({ a, inhalt }) => ({ anmeldung: a.id, lager: lagerId, ...entwurf(inhalt) })).reverse() })] : []),
    ...(await Promise.all(veraltet.map(({ r, neu }) => ruf(`/${r.id}`, "PUT", { stand: r.updated, ...entwurf(neu!) })))),
    ...(await Promise.all(ueberzaehlig.map(({ r }) => ruf(`/${r.id}`, "DELETE", { stand: r.updated })))),
  ];
  neuLaden();
  // Hat ein zweites offenes Fenster dasselbe schon erledigt, ist das kein Fehler.
  return antworten.every((a) => a.ok || a.status === 409 || a.status === 404) ? { ok: true, meldung: "Entwürfe sind auf dem neusten Stand" } : { ok: false, meldung: "Die Entwürfe konnten nicht erstellt werden. Bitte die Seite neu laden." };
}

/** Nach einem Storno: von selbst entsteht keine zweite Rechnung. */
export async function neueRechnung(id: string): Promise<Antwort> {
  await requireEditor();
  const daten = await rechnungLaden(id);
  if (!daten?.neu) return { ok: false, meldung: "Preise oder Anmeldung fehlen." };
  const antwort = await ruf("", "POST", { entwuerfe: [{ anmeldung: daten.rechnung.anmeldung, lager: daten.lager.id, ...entwurf(daten.neu) }] });
  neuLaden();
  return antwort.ok ? { ok: true, meldung: "Neuer Entwurf erstellt" } : { ok: false, meldung: "Der Entwurf konnte nicht erstellt werden." };
}

export async function speichern(id: string, stand: string, roh: unknown): Promise<Antwort> {
  const grund = await abgemeldet();
  if (grund) return { ok: false, meldung: grund };
  const daten = rechnungPruefen(roh);
  if (!daten) return { ok: false, meldung: "Bitte die Beträge prüfen." };
  const antwort = await ruf(`/${id}`, "PUT", { stand, ...daten, total: summe(daten.zeilen, daten.zusatz) });
  if (antwort.ok) neuLaden();
  return antwort.ok ? { ok: true, meldung: "Gespeichert ✓" } : { ok: false, meldung: antwort.status === 409 ? VERALTET : "Speichern fehlgeschlagen." };
}

/** Eigene Änderungen verwerfen und wieder rechnen, was Anmeldung und Preise ergeben. `stand`: die Fassung auf dem Bildschirm, nur sie wird verworfen. */
export async function neuBerechnen(id: string, stand: string): Promise<Antwort> {
  await requireEditor();
  const daten = await rechnungLaden(id);
  if (!daten?.neu) return { ok: false, meldung: "Preise oder Anmeldung fehlen." };
  const antwort = await ruf(`/${id}`, "PUT", { stand, ...entwurf(daten.neu) });
  if (antwort.ok) neuLaden();
  return antwort.ok ? { ok: true, meldung: "Neu berechnet" } : { ok: false, meldung: VERALTET };
}

/** Freigeben, immer einzeln. `stand`, `gesehen` und `fuer` sind Rechnung, Vorschlag und Grundlage auf dem Bildschirm: Geprüft ist nur, was jemand gesehen hat. */
export async function pruefen(id: string, stand: string, gesehen: string, fuer: string): Promise<Antwort> {
  await requireEditor();
  const daten = await rechnungLaden(id);
  if (daten?.fehlt) return { ok: false, meldung: daten.fehlt };
  // Das Nachführen ist gescheitert: Freigegeben gälte der alte Betrag als gewollt und bliebe für immer stehen.
  if (daten?.unberuehrt && daten.geaendert) return { ok: false, meldung: "Der Betrag ist noch nicht auf dem neusten Stand. Bitte zuerst die Entwürfe nachführen." };
  if (!daten?.neu || standVon(daten.neu) !== gesehen || daten.fuer !== fuer) return { ok: false, meldung: "Anmeldung oder Preise wurden inzwischen geändert. Bitte die Seite neu laden." };
  const antwort = await ruf(`/${id}/geprueft`, "POST", { stand, stand_anmeldung: gesehen, geprueft_fuer: fuer });
  neuLaden();
  return antwort.ok ? { ok: true, meldung: "Geprüft ✓" } : { ok: false, meldung: VERALTET };
}

/** `gesehen`: die Fassung auf dem Bildschirm. */
async function eineSenden(id: string, gesehen: string): Promise<Antwort> {
  const daten = await rechnungLaden(id);
  if (!daten) return { ok: false, meldung: "Diese Rechnung gibt es nicht mehr." };
  const { rechnung: r, lager, ersetzt } = daten;
  if (r.status !== "entwurf") return { ok: false, meldung: "Diese Rechnung ist schon verschickt." };
  if (!daten.geprueft) return { ok: false, meldung: daten.fehlt || "Diese Rechnung ist noch nicht geprüft." };
  const reserviert = await ruf(`/${id}/nummer`, "POST", { stand: gesehen });
  if (!reserviert.ok) return { ok: false, meldung: VERALTET };
  const { nummer, stand } = (await reserviert.json()) as { nummer: string; stand: string };
  const pdf = await pdfErzeugen(daten, nummer);
  const mail = {
    // Aus der Anmeldung: Ein von Hand angepasster Entwurf hätte sonst noch die alte Adresse.
    an: daten.anmeldung!.kontakt.email, betreff: `Rechnung fürs Lager ${lager.jahr}`, pdf: `Rechnung-${nummer}.pdf`,
    ...mailInhalt({
      zeitraum: lagerAngaben(lager).zeitraum, titel: `Rechnung fürs Lager ${lager.jahr}`,
      inhalt: absaetze(`Hoi ${anrede(daten.anmeldung!.kontakt, daten.anmeldung!.personen)}`, `Im Anhang ist die Lagerrechnung.${ersetzt ? ` Sie ersetzt die Rechnung ${ersetzt}.` : ""} Stimmt etwas nicht, genügt eine Antwort auf diese Mail.`),
      gruss: GRUSS,
      vorschau: `CHF ${franken(r.total)}${r.total > 0 ? `, zahlbar bis ${formatTag(r.frist)}` : ""}`,
      teile: [betragFeld(r.total < 0 ? "Guthaben" : "Zu bezahlen", `CHF ${franken(Math.abs(r.total))}`, [...(r.total > 0 ? [["Zahlbar bis", `${formatTag(r.frist)} ${r.frist.slice(0, 4)}`] as [string, string]] : []), ["Rechnung", nummer]])],
    }),
  };
  const form = new FormData();
  form.set("daten", JSON.stringify({ stand, anmeldung: daten.anmeldung!.updated, planung: daten.planung!.updated, zeitraum: lager.datum_von + lager.datum_bis, mail }));
  form.set("pdf", new Blob([new Uint8Array(pdf)], { type: "application/pdf" }), mail.pdf);
  const antwort = await pbWebsite(`/api/rechnung/${id}/senden`, { method: "POST", body: form });
  return antwort.ok ? { ok: true, meldung: `Rechnung ${nummer} wird verschickt` } : { ok: false, meldung: antwort.status === 409 ? VERALTET : "Senden fehlgeschlagen. Es ist nichts hinausgegangen." };
}

export async function senden(id: string, stand: string): Promise<Antwort> {
  await requireEditor();
  const antwort = await eineSenden(id, stand);
  if (antwort.ok) after(postVersenden);
  neuLaden();
  return antwort;
}

/** Alle zusammen erst, wenn jede einzelne geprüft ist. `gesehen`: genau diese Rechnungen in dieser Fassung standen auf dem Bildschirm. */
export async function alleSenden(lagerId: string, gesehen: [id: string, stand: string][]): Promise<Antwort> {
  await requireEditor();
  const daten = await rechnungenLaden(lagerId), entwuerfe = daten?.eintraege.filter((e) => e.r.status === "entwurf") ?? [];
  if (!daten || daten.nachzufuehren || entwuerfe.some((e) => !e.geprueft)) { neuLaden(); return { ok: false, meldung: "Zuerst jede Rechnung prüfen. Es ist nichts hinausgegangen." }; }
  if (entwuerfe.length !== gesehen.length || entwuerfe.some(({ r }) => !gesehen.some(([id, stand]) => id === r.id && stand === r.updated))) { neuLaden(); return { ok: false, meldung: "Die Liste hat sich inzwischen geändert. Bitte nochmals ansehen. Es ist nichts hinausgegangen." }; }
  let gesendet = 0;
  const offen: string[] = [];
  for (const { r } of entwuerfe.reverse()) {
    // Scheitert eine, etwa beim PDF, gehen die übrigen trotzdem hinaus.
    const antwort = await eineSenden(r.id, r.updated).catch((e): Antwort => { console.error("fitundfun: Rechnung nicht verschickt", e); return { ok: false, meldung: "Senden fehlgeschlagen." }; });
    if (antwort.ok) gesendet++;
    else offen.push(`${r.an.name}: ${antwort.meldung}`);
  }
  if (gesendet) after(postVersenden);
  neuLaden();
  const text = gesendet === 1 ? "1 Rechnung wird verschickt" : `${gesendet} Rechnungen werden verschickt`;
  return { ok: !offen.length, meldung: offen.length ? `${text}. Nicht verschickt: ${offen.join(" ")}` : text };
}

/** `von`: der Stand auf dem Bildschirm. «Keine Rechnung» in einem alten Fenster darf nichts stornieren, was schon verschickt ist. */
export async function statusSetzen(id: string, status: "gesendet" | "bezahlt" | "storniert", von: Rechnung["status"], stand?: string): Promise<Antwort> {
  await requireEditor();
  const antwort = await ruf(`/${id}/status`, "POST", { status, von, stand });
  neuLaden();
  return antwort.ok ? { ok: true, meldung: { gesendet: "Wieder offen", bezahlt: "Als bezahlt markiert", storniert: "Storniert" }[status] } : { ok: false, meldung: VERALTET };
}
