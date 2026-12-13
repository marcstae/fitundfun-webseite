import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Handy-Menü als Blatt von unten, Werte wie Vaul (Radix-Drawer von Emil Kowalski).
/** Versatz beim Ziehen: nach unten 1:1, nach oben gedämpft wie ein Gummiband. */
export function blattVersatz(dy: number): number {
  return dy >= 0 ? dy : Math.min(0, 8 * (2 - Math.log(1 - dy)));
}

/** Schliessen ab einem Viertel der Höhe oder bei einem schnellen Wisch (über 0,4 px/ms). */
export function blattSchliessen(dy: number, dauerMs: number, hoehe: number): boolean {
  return dy > 0 && (dy >= hoehe * 0.25 || dy / Math.max(dauerMs, 1) > 0.4);
}

/** Eintrag um eine Stelle nach oben (-1) oder unten (1) tauschen; am Rand dieselbe Liste zurück. */
export function getauscht<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const ziel = index + delta;
  if (ziel < 0 || ziel >= items.length) return items;
  const neu = [...items];
  [neu[index], neu[ziel]] = [neu[ziel], neu[index]];
  return neu;
}
