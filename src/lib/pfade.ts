/** Adressen im Cockpit: Alles zu einem Lager liegt unter dem Lager. */
export const lagerPfad = (lager: string, ...teile: string[]) => ["/admin/lager", lager, ...teile].join("/");
/** Öffnet unter «Einrichten» gleich den richtigen Abschnitt. Das Lagerpasswort gilt für alle Lager und steht beim Konto. */
export const schrittPfad = (lager: string, schritt: string) => schritt === "passwort" ? "/admin/konto#lagerpasswort" : `${lagerPfad(lager)}?schritt=${schritt}#${schritt}`;
