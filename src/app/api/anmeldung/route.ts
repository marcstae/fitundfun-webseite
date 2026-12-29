import { cookies } from "next/headers";
import { after } from "next/server";
import { FAMILY_ACCESS_COOKIE, hasFamilyAccess } from "@/features/auth/family-access";
import { anmeldefenster, anmeldungSpeichern } from "@/features/anmeldung/annehmen";
import { getLagerByJahr } from "@/features/lager/oeffentlich";
import { anmeldungOffen } from "@/features/planung/stand";
import { postVersenden } from "@/features/post/versand";
import { jsonLesen } from "@/lib/anfrage";
import { zuerichTag } from "@/lib/datum";
import { clientIp } from "@/lib/ip";
import { pbRequest } from "@/lib/pb";
import { siteUrl } from "@/lib/site";
import { zuViele } from "@/lib/zaehler";

const antwort = (status: number, daten: object) => Response.json(daten, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Anmeldung einer Familie. Bewusst eine Route und keine Server Action: Deren Kennung ändert sich mit jedem
 * Deploy, und wer das Formular schon offen hat, könnte danach nicht mehr absenden.
 */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== siteUrl()) return antwort(403, {});
  if (!(await hasFamilyAccess((await cookies()).get(FAMILY_ACCESS_COOKIE)?.value))) {
    // Bei einem Ausfall ist nicht das Lagerpasswort schuld.
    return pbRequest().health.check().then(() => antwort(401, {}), () => antwort(503, {}));
  }
  if (zuViele("anmeldung", clientIp(req.headers), 30)) return antwort(429, {});
  // Erst jetzt lesen: Wer keinen Zugang hat, schickt nichts Grosses.
  const daten = (await jsonLesen(req, 200_000)) as { jahr?: unknown; schluessel?: unknown; angaben?: unknown } | null | undefined;
  if (daten === undefined) return antwort(413, {});
  if (typeof daten?.schluessel !== "string" || !/^[0-9a-f-]{36}$/.test(daten.schluessel) || !Number.isInteger(daten.jahr)) return antwort(400, {});
  try {
    const lager = await getLagerByJahr(daten.jahr as number);
    if (!lager) return antwort(404, {});
    const fenster = await anmeldefenster(lager);
    // Wer kurz vor Mitternacht angefangen hat, soll noch absenden können.
    if (!anmeldungOffen(lager, fenster, zuerichTag()) && !anmeldungOffen(lager, fenster, zuerichTag(new Date(Date.now() - 2 * 3_600_000)))) return antwort(410, {});
    const ergebnis = await anmeldungSpeichern({ lager, roh: daten.angaben, schluessel: daten.schluessel, quelle: "formular", mailAn: fenster.mail_an });
    if (!ergebnis.ok) return ergebnis.grund === "angaben" ? antwort(422, { fehler: ergebnis.fehler }) : antwort(409, {});
    after(postVersenden);
    return antwort(200, {});
  } catch (e) {
    console.error("fitundfun: Anmeldung nicht gespeichert", e);
    return antwort(503, {});
  }
}
