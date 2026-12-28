import { cookies } from "next/headers";
import { after } from "next/server";
import { FAMILY_ACCESS_COOKIE, hasFamilyAccess } from "@/features/auth/family-access";
import { anmeldefenster, anmeldungOffen, anmeldungSpeichern } from "@/features/anmeldung/annehmen";
import { getLagerByJahr } from "@/features/lager/oeffentlich";
import { postVersenden } from "@/features/post/versand";
import { clientIp } from "@/lib/ip";
import { pbRequest } from "@/lib/pb";
import { siteUrl } from "@/lib/site";

const antwort = (status: number, daten: object) => Response.json(daten, { status, headers: { "Cache-Control": "no-store" } });

// ponytail: Zähler im Speicher, je Prozess. Das Lagerpasswort davor hält Fremde ab, das hier nur Unfug.
const zaehler = new Map<string, { anzahl: number; bis: number }>();
function zuViele(ip: string): boolean {
  const jetzt = Date.now(), alt = zaehler.get(ip);
  if (!alt || alt.bis < jetzt) {
    if (zaehler.size > 5000) zaehler.clear();
    zaehler.set(ip, { anzahl: 1, bis: jetzt + 3_600_000 });
    return false;
  }
  return ++alt.anzahl > 30;
}

/**
 * Anmeldung einer Familie. Bewusst eine Route und keine Server Action: Deren Kennung ändert sich mit jedem
 * Deploy, und wer das Formular schon offen hat, könnte danach nicht mehr absenden.
 */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== siteUrl()) return antwort(403, {});
  if (Number(req.headers.get("content-length") || 0) > 200_000) return antwort(413, {});
  const daten = (await req.json().catch(() => null)) as { jahr?: unknown; schluessel?: unknown; angaben?: unknown } | null;
  if (typeof daten?.schluessel !== "string" || !/^[0-9a-f-]{36}$/.test(daten.schluessel) || !Number.isInteger(daten.jahr)) return antwort(400, {});
  if (!(await hasFamilyAccess((await cookies()).get(FAMILY_ACCESS_COOKIE)?.value))) {
    // Bei einem Ausfall ist nicht das Lagerpasswort schuld.
    return pbRequest().health.check().then(() => antwort(401, {}), () => antwort(503, {}));
  }
  if (zuViele(clientIp(req.headers))) return antwort(429, {});
  try {
    const lager = await getLagerByJahr(daten.jahr as number);
    if (!lager) return antwort(404, {});
    const fenster = await anmeldefenster(lager);
    // Wer kurz vor Mitternacht angefangen hat, soll noch absenden können.
    if (!anmeldungOffen(lager, fenster) && !anmeldungOffen(lager, fenster, new Date(Date.now() - 2 * 3_600_000))) return antwort(410, {});
    const ergebnis = await anmeldungSpeichern({ lager, roh: daten.angaben, schluessel: daten.schluessel, quelle: "formular", mailAn: fenster.mail_an });
    if (!ergebnis.ok) return ergebnis.grund === "angaben" ? antwort(422, { fehler: ergebnis.fehler }) : antwort(409, {});
    after(postVersenden);
    return antwort(200, {});
  } catch (e) {
    console.error("fitundfun: Anmeldung nicht gespeichert", e);
    return antwort(503, {});
  }
}
