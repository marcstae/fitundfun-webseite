function luminanz(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG-Kontrast zweier Farben (#rrggbb): 1 bis 21. */
export function kontrast(a: string, b: string): number {
  const [hell, dunkel] = [luminanz(a), luminanz(b)].sort((x, y) => y - x);
  return (hell + 0.05) / (dunkel + 0.05);
}

/** Standardfarben wie in globals.css: Eisblau auf hellem, Signalorange auf dunklem Grund. */
export const AKZENT_STANDARD = "#2563eb";
export const AKZENT_DUNKEL_STANDARD = "#ff5a36";
/** Nachtblau (--color-ink): dunkler Grund und Schrift auf dem Orange. */
export const DUNKLER_GRUND = "#0f1e33";

/**
 * Akzentfarbe aus dem Cockpit, nur wenn gültig und lesbar (≥ 4.5:1) gegenüber `gegen`:
 * Blau trägt weisse Schrift, Orange steht auf Nachtblau und trägt nachtblaue Schrift.
 */
export function akzentfarbe(wert: unknown, gegen = "#ffffff"): string | null {
  return typeof wert === "string" && /^#[0-9a-f]{6}$/i.test(wert) && kontrast(wert, gegen) >= 4.5
    ? wert.toLowerCase()
    : null;
}
