const zaehler = new Map<string, { anzahl: number; bis: number }>();

/**
 * Mehr als `erlaubt` Anfragen pro Stunde von derselben Adresse?
 * ponytail: im Speicher, je Prozess. Reicht gegen Unfug bei einem einzigen Webserver, sonst in die Datenbank.
 */
export function zuViele(wofuer: string, ip: string, erlaubt: number): boolean {
  const jetzt = Date.now(), schluessel = `${wofuer} ${ip}`, alt = zaehler.get(schluessel);
  if (!alt || alt.bis < jetzt) {
    if (zaehler.size > 5000) zaehler.clear();
    zaehler.set(schluessel, { anzahl: 1, bis: jetzt + 3_600_000 });
    return false;
  }
  return ++alt.anzahl > erlaubt;
}
