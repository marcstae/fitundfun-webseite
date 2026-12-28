/** Adresse aus dem amtlichen Verzeichnis. Ohne Hausnummer endet die Strasse mit einem Leerschlag, zum Weitertippen. */
export interface Vorschlag { strasse: string; plz: string; ort: string }

const klar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Antwort von swisstopo auf das Nötige kürzen. Der Dienst liefert immer etwas, auch wenn nichts passt. Eine
 * Bahnhofstrasse gibt es überall: Zuerst kommen die getippte Hausnummer und der Kanton, aus dem die Anfrage stammt.
 */
export function vorschlaege(daten: unknown, gesucht: string, kanton = ""): Vorschlag[] {
  const treffer = (daten as { results?: { attrs?: { label?: unknown; detail?: unknown } }[] } | null)?.results;
  const anfang = klar(gesucht).match(/[a-z]{2,}/)?.[0].slice(0, 4);
  if (!Array.isArray(treffer) || !anfang) return [];
  const nummer = klar(gesucht).match(/[a-z.]\s+(\d+\s?[a-z]?)(?=\s|,|$)/)?.[1].replace(/\s/, "");
  const liste = new Map<string, Vorschlag & { rang: number }>();
  for (const { attrs } of treffer) {
    const m = typeof attrs?.label === "string" && attrs.label.match(/^(.+?)\s*<b>(\d{4}) (.+)<\/b>$/);
    // «12.1» und «1a.1» sind Garagen und Anbauten.
    if (!m || /[<>]/.test(m[1] + m[3]) || /\d[a-z]?\.\d/.test(m[1]) || !klar(m[1]).split(/[\s'’.-]+/).some((wort) => wort.startsWith(anfang))) continue;
    liste.set(attrs!.label as string, { strasse: m[1].replace(/ #$/, " "), plz: m[2], ort: m[3], rang: (nummer && klar(m[1]).endsWith(` ${nummer}`) ? 2 : 0) + (kanton && String(attrs!.detail).endsWith(` ch ${kanton.toLowerCase()}`) ? 1 : 0) });
  }
  return [...liste.values()].sort((a, b) => b.rang - a.rang).slice(0, 30).map(({ strasse, plz, ort }) => ({ strasse, plz, ort }));
}
