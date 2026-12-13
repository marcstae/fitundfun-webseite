/** Die alte Adresse der Website; leitet mit ?alt=1 auf fitund.fun weiter. */
export const ALTE_ADRESSE = "fitundfun.marcstaeuble.ch";
/** Ganze URL eines Ereignisses aus Host und Pfad; ohne Host leer. */
export const adresse = (host: string, pfad: string) => (host && pfad ? `https://${host}${pfad}` : "");
/** Einstieg zum Anzeigen: ganze URL; ohne gespeicherten Host (vor E-18) der Pfad oder der Name des Dokuments. */
export const einstiegText = (host = "", pfad = "", sonst = "") => adresse(host, pfad) || pfad || sonst;

// Erkennbare Dienste mit Namen (und Favicon, siehe herkunftDomain). Android meldet Apps als
// android-app://com.google.android.gm. Unbekannte Webmail: «E-Mail»; Unbekanntes sonst: die Domain.
const QUELLEN: [RegExp, string][] = [
  [/^mail\.google\.|^com\.google\.android\.gm$/, "Gmail"],
  [/^outlook\.(live|office|office365)\.com$|^com\.microsoft\.office\.outlook$/, "Outlook"],
  [/(^|\.)bluewin\.ch$/, "Bluewin"],
  [/(^|\.)gmx\.(ch|de|net|at)$/, "GMX"],
  [/(^|\.)web\.de$/, "Web.de"],
  [/(^|\.)icloud\.com$/, "iCloud Mail"],
  [/^mail\./, "E-Mail"],
  [/^teams\.(microsoft|live)\.com$|^teams\.[a-z.]*\.microsoft$|^com\.microsoft\.teams$/, "Microsoft Teams"],
  [/whatsapp/, "WhatsApp"],
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/duckduckgo\.com$/, "DuckDuckGo"],
  [/ecosia\.org$/, "Ecosia"],
  [/(^|\.)facebook\.com$|^fb\.me$/, "Facebook"],
  [/instagram\.com$/, "Instagram"],
];
/** Ohne Herkunft: Mail-Apps (iPhone), Lesezeichen, eingetippte Adresse. */
export const DIREKT = "Direkt";

// Domain für den Icon-Dienst von DuckDuckGo; ein Pfad (/icons/…) ist ein eigenes Icon. Gmail: DuckDuckGo
// liefert für gmail.com dasselbe «G» wie für Google, darum das Gmail-Logo aus Simple Icons (CC0).
const FAVICON: Record<string, string> = {
  Gmail: "/icons/gmail.svg",
  Outlook: "outlook.com",
  Bluewin: "bluewin.ch",
  GMX: "gmx.ch",
  "Web.de": "web.de",
  "iCloud Mail": "icloud.com",
  "Microsoft Teams": "teams.microsoft.com",
  WhatsApp: "whatsapp.com",
  Google: "google.com",
  Bing: "bing.com",
  DuckDuckGo: "duckduckgo.com",
  Ecosia: "ecosia.org",
  Facebook: "facebook.com",
  Instagram: "instagram.com",
};
/** Bildadresse fürs Favicon einer Herkunft; null für «Direkt» und «E-Mail» (eigenes Symbol). */
export function herkunftIcon(name: string): string | null {
  if (name === DIREKT || name === "E-Mail") return null;
  // Nur eigene Einträge: «constructor» als Herkunft (Referrer frei wählbar) träfe sonst Object.prototype.
  const ziel = Object.hasOwn(FAVICON, name) ? FAVICON[name] : /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(name) ? name : null;
  if (!ziel) return null;
  return ziel.startsWith("/") ? ziel : `https://icons.duckduckgo.com/ip3/${ziel}.ico`;
}

/** Woher jemand kam; "" für Wechsel innerhalb der Website. Ohne Referrer: Link aus Mail, App oder Lesezeichen. */
export function herkunft(referrer: string | null | undefined, eigenerHost: string): string {
  if (!referrer) return DIREKT;
  let host: string;
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return DIREKT;
  }
  if (!host) return DIREKT;
  // Der Host-Header kann einen Port tragen (localhost:3100), hostname nie.
  if (host === eigenerHost.replace(/^www\./, "").replace(/:\d+$/, "")) return "";
  return QUELLEN.find(([muster]) => muster.test(host))?.[1] ?? host.slice(0, 100);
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
