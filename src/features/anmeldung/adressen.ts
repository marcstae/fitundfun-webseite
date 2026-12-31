/** Adresse aus dem amtlichen Verzeichnis. Ohne Hausnummer endet die Strasse mit einem Leerschlag, zum Weitertippen. */
export interface Vorschlag { strasse: string; plz: string; ort: string }

const klar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const reihenfolge = new Intl.Collator("de-CH", { numeric: true });
const haus = /^(.+) (\d+\s?[a-z]?)$/;

/** Schon vorhandene Treffer beim Tippen sofort eingrenzen. «1» passt auch zu «10» und «12a». */
export function hausnummern(liste: Vorschlag[], eingabe: string) {
  const suche = klar(eingabe).match(/^(.+?)\s+(\d+\s?[a-z]?)?\s*$/);
  if (!suche) return liste;
  const nummer = suche[2]?.replace(/\s/g, "") ?? "";
  const passend = liste.filter((v) => {
    const m = klar(v.strasse).match(haus);
    return m && m[1] === suche[1].trim() && m[2].replace(/\s/g, "").startsWith(nummer);
  });
  if (passend.length) return passend;
  // Bei abgekürztem Strassennamen oder einem weiteren Wort («Rue de …») bleibt die normale Suche zuständig.
  return nummer ? liste.filter((v) => klar(v.strasse).match(haus)?.[2].replace(/\s/g, "").startsWith(nummer)) : liste;
}

interface Treffer {
  attrs?: { label?: unknown; detail?: unknown };
  attributes?: { stn_label?: unknown; adr_number?: unknown; zip_label?: unknown };
}

function adresse({ attrs, attributes: a }: Treffer): Vorschlag | undefined {
  if (typeof a?.stn_label === "string" && typeof a.adr_number === "string" && /^\d+[a-z]?$/i.test(a.adr_number) && typeof a.zip_label === "string") {
    const ort = a.zip_label.match(/^(\d{4}) (.+)$/);
    if (ort) return { strasse: `${a.stn_label} ${a.adr_number}`, plz: ort[1], ort: ort[2] };
  }
  const m = typeof attrs?.label === "string" && attrs.label.match(/^(.+?)\s*<b>(\d{4}) (.+)<\/b>$/);
  if (m) return { strasse: m[1].replace(/ #$/, " "), plz: m[2], ort: m[3] };
}

/**
 * Antwort von swisstopo auf das Nötige kürzen. Der Dienst liefert immer etwas, auch wenn nichts passt. Eine
 * Bahnhofstrasse gibt es überall: Zuerst kommen die getippte Hausnummer und der Kanton, aus dem die Anfrage stammt.
 */
export function vorschlaege(daten: unknown, gesucht: string, kanton = ""): Vorschlag[] {
  const treffer = (daten as { results?: Treffer[] } | null)?.results;
  const anfang = klar(gesucht).match(/[a-z]{2,}/)?.[0].slice(0, 4);
  if (!Array.isArray(treffer) || !anfang) return [];
  const nummer = klar(gesucht).match(/[a-z.]\s+(\d+\s?[a-z]?)(?=\s|,|$)/)?.[1].replace(/\s/, "");
  const liste = new Map<string, Vorschlag & { rang: number }>();
  for (const eintrag of treffer) {
    const v = eintrag && adresse(eintrag);
    // «12.1» und «1a.1» sind Garagen und Anbauten.
    if (!v || /[<>]/.test(v.strasse + v.ort) || /\d[a-z]?\.\d/.test(v.strasse) || !klar(v.strasse).split(/[\s'’.-]+/).some((wort) => wort.startsWith(anfang))) continue;
    const rang = (nummer && klar(v.strasse).endsWith(` ${nummer}`) ? 2 : 0) + (kanton && String(eintrag.attrs?.detail).endsWith(` ch ${kanton.toLowerCase()}`) ? 1 : 0);
    const key = `${v.strasse} ${v.plz} ${v.ort}`;
    if (!liste.has(key)) liste.set(key, { ...v, rang });
  }
  const nummern = !!nummer || /\s$/.test(gesucht);
  const sortiert = [...liste.values()].sort((a, b) => b.rang - a.rang || (nummern ? reihenfolge.compare(a.strasse, b.strasse) : 0));
  return sortiert.slice(0, nummern ? undefined : 30).map(({ strasse, plz, ort }) => ({ strasse, plz, ort }));
}
