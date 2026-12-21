import type { Auswertung } from "./typen.ts";

/** Die alte Adresse der Website; leitet mit ?alt=1 auf fitund.fun weiter. */
export const ALTE_ADRESSE = "fitundfun.marcstaeuble.ch";
/** Ganze URL eines Ereignisses aus Host und Pfad; ohne Host leer. */
export const adresse = (host: string, pfad: string) => (host && pfad ? `https://${host}${pfad}` : "");
/** Einstieg zum Anzeigen: ganze URL; ohne gespeicherten Host (vor E-18) der Pfad oder der Name des Dokuments. */
export const einstiegText = (host = "", pfad = "", sonst = "") => adresse(host, pfad) || pfad || sonst;

/** Direktaufruf, Lesezeichen oder eine App, die keine Herkunft übermittelt. */
export const DIREKT = "Direkt";

type Kategorie = "E-Mail" | "Messenger" | "Suchmaschinen" | "Social Media" | "Websites" | "Apps" | "Direkt / unbekannt";

// Die gleichen Regeln gelten beim Erfassen, bei früher als Domain gespeicherten Diensten und in den Hinweisen.
// Exakte Domains und Paketnamen: Das Newsportal von Bluewin ist kein Beleg für einen Mail-Klick.
const DIENSTE: [name: string, gruppe: Kategorie, domain: RegExp, app?: RegExp][] = [
  ["Bluewin Mail", "E-Mail", /^(email|webmail|mail)\.bluewin\.ch$/],
  ["Sunrise Mail", "E-Mail", /^(appsuite|webmail|mail)\.sunrise\.ch$/],
  ["Proton Mail", "E-Mail", /^mail\.(proton\.me|protonmail\.com)$/, /^ch\.protonmail\.android$/],
  ["Gmail", "E-Mail", /^mail\.google\.com$/, /^com\.google\.android\.gm$/],
  ["Outlook", "E-Mail", /^outlook\.(live|office|office365)\.com$|^outlook\.cloud\.microsoft$/, /^com\.microsoft\.office\.outlook$/],
  ["GMX", "E-Mail", /^(3c|mail|webmail|navigator)\.gmx\.(ch|de|net|at)$/],
  ["Web.de", "E-Mail", /^(3c|mail|webmail|navigator)\.web\.de$/],
  ["iCloud Mail", "E-Mail", /^mail\.icloud\.com$/],
  ["E-Mail", "E-Mail", /^(webmail|mail)\./],
  ["Microsoft Teams", "Messenger", /^teams\.(microsoft\.com|live\.com|(?:[a-z.]+\.)?microsoft)$/, /^com\.microsoft\.teams$/],
  ["WhatsApp", "Messenger", /(^|\.)whatsapp\.com$|^wa\.me$/, /^com\.whatsapp(?:\.w4b)?$/],
  ["Telegram", "Messenger", /^(web\.telegram\.org|t\.me)$/, /^org\.telegram\.messenger$/],
  ["Messenger", "Messenger", /(^|\.)messenger\.com$|^m\.me$/, /^com\.facebook\.orca$/],
  ["Google", "Suchmaschinen", /^google\.(com|ch|de|at|fr|it|li|co\.uk)$/, /^com\.google\.android\.googlequicksearchbox$/],
  ["Bing", "Suchmaschinen", /(^|\.)bing\.com$/],
  ["DuckDuckGo", "Suchmaschinen", /(^|\.)duckduckgo\.com$/],
  ["Ecosia", "Suchmaschinen", /(^|\.)ecosia\.org$/],
  ["Facebook", "Social Media", /(^|\.)facebook\.com$|^fb\.me$/, /^com\.facebook\.katana$/],
  ["Instagram", "Social Media", /(^|\.)instagram\.com$/, /^com\.instagram\.android$/],
];

const gruppen = new Map(DIENSTE.map(([name, gruppe]) => [name, gruppe]));

function webdienst(host: string) {
  return DIENSTE.find(([, , domain]) => domain.test(host))?.[0];
}

/** Leere Herkunft bei interner Navigation. */
export function herkunft(referrer: string | null | undefined, eigenerHost: string, ua = ""): string {
  const ziel = referrer && URL.parse(referrer);
  if (ziel && ziel.hostname) {
    const host = ziel.hostname.toLowerCase().replace(/\.$/, "");
    if (ziel.protocol === "http:" || ziel.protocol === "https:") {
      const domain = host.replace(/^www\./, "");
      if (domain === eigenerHost.replace(/^www\./, "").replace(/:\d+$/, "")) return "";
      return webdienst(domain) ?? domain.slice(0, 100);
    }
    if (ziel.protocol === "android-app:") {
      const app = DIENSTE.find(([, , , muster]) => muster?.test(host));
      if (app) return app[0];
      if (host === "ch.swisscom.bluewin") return "blue News & E-Mail";
    }
  }
  if (/FBAN\/(MessengerForiOS|Orca-Android)|FB_IAB\/MESSENGER/.test(ua)) return "Messenger";
  if (/\bInstagram\b/.test(ua)) return "Instagram";
  if (/FBAN\/|FB_IAB\/FB/.test(ua)) return "Facebook";
  return DIREKT;
}

export function herkunftName(wert = "") {
  if (wert === DIREKT) return "Direkt / unbekannt";
  if (wert === "Bluewin") return "Bluewin (Dienst unbekannt)";
  return wert.includes(".") ? webdienst(wert) ?? wert : wert;
}

export function kategorie(name: string): Kategorie {
  if (name === "Direkt / unbekannt") return name;
  if (name === "blue News & E-Mail") return "Apps";
  return gruppen.get(name) ?? "Websites";
}

/** SQLite zählt gleiche Kombinationen zusammen. Pro Person zählen Dienst und Kategorie jeweils nur einmal. */
export function herkunftGruppen(zeilen: Auswertung["herkunft"]) {
  const summen = new Map<Kategorie, number>();
  const dienste = new Map<string, number>();
  for (const { quellen, anzahl } of zeilen) {
    const namen = new Set((JSON.parse(quellen) as string[]).map(herkunftName));
    for (const name of namen) dienste.set(name, (dienste.get(name) ?? 0) + anzahl);
    for (const gruppe of new Set([...namen].map(kategorie))) summen.set(gruppe, (summen.get(gruppe) ?? 0) + anzahl);
  }
  const sortiert = <T extends string>(werte: Map<T, number>) => [...werte]
    .map(([name, anzahl]) => ({ name, anzahl }))
    .sort((a, b) => b.anzahl - a.anzahl || a.name.localeCompare(b.name, "de-CH"));
  const details = Map.groupBy(sortiert(dienste), (d) => kategorie(d.name));
  return sortiert(summen).map((gruppe) => ({ ...gruppe, dienste: details.get(gruppe.name) ?? [] }));
}

const BROWSER: [RegExp, string][] = [
  // In-App-Browser zuerst (ihre Kennung enthält oft auch Safari oder Chrome); Version der App ist hier ohne Nutzen.
  [/Instagram/, "Instagram-App"],
  [/FBAN|FBAV|FB_IAB/, "Facebook-App"],
  [/ GSA\//, "Google-App"],
  [/Edg(?:A|iOS)?\/(\d+)/, "Microsoft Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/(?:CriOS|Chrome)\/(\d+)/, "Google Chrome"],
  [/Version\/(\d+)[.\d]* (?:Mobile\/\S+ )?Safari/, "Safari"],
];
/** «Microsoft Edge 158» aus der Browserkennung; leer, wenn unbekannt. */
export function browser(ua: string): string {
  for (const [muster, name] of BROWSER) {
    const treffer = muster.exec(ua);
    if (treffer) return treffer[1] ? `${name} ${treffer[1]}` : name;
  }
  return "";
}
