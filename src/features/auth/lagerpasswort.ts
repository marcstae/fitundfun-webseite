"use server";

import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { hashLagerpasswort, pruefeLagerpasswortHash } from "./family-access";
import { istEditor, sitzungskonto } from "./sitzung";
import { pbRequest } from "@/lib/pb";
import type { LagerpasswortRecord } from "@/lib/pb-types";

export async function lagerpasswortAendern(
  password: string,
  confirmation: string
): Promise<{ ok: boolean; message: string }> {
  // Bewusst keine Längen- oder Zeichenvorgaben: Die Lagerleitung wählt ein Passwort, das
  // sich Familien merken können. Schutz gegen Durchprobieren bietet das Versuchslimit.
  if (typeof password !== "string" || !password) {
    return { ok: false, message: "Bitte ein Lagerpasswort eingeben." };
  }
  if (password !== confirmation) {
    return { ok: false, message: "Die Passwörter stimmen nicht überein." };
  }

  const pb = pbRequest((await cookies()).toString());
  try {
    if (!istEditor(await sitzungskonto(pb))) throw new Error("Keine Berechtigung");

    const result = await pb
      .collection("lagerpasswort")
      .getList<LagerpasswortRecord>(1, 1, { fields: "id,password_hash,cookie_version" });
    const current = result.items[0];
    // Gleiches Passwort nochmals gespeichert (z. B. damit es im Konto lesbar wird):
    // bestehende Zugänge der Familien nicht abmelden.
    const unveraendert =
      !!current?.password_hash && (await pruefeLagerpasswortHash(password, current.password_hash));
    const data = {
      passwort: password,
      // Zufällig statt hochgezählt: Nach einer Wiederherstellung ergäbe Zählen frühere Kennungen wieder.
      ...(!unveraendert && { password_hash: await hashLagerpasswort(password), cookie_version: randomInt(1, 2 ** 48 - 1) }),
    };
    if (current) {
      await pb.collection("lagerpasswort").update(current.id, {
        ...data, vorher: JSON.stringify({ cookie_version: current.cookie_version }),
      });
    } else {
      await pb.collection("lagerpasswort").create(data);
    }
    return {
      ok: true,
      message: unveraendert
        ? "Lagerpasswort gespeichert. Es ist unverändert, bestehende Zugänge bleiben gültig."
        : "Lagerpasswort gespeichert. Bestehende Zugänge wurden abgemeldet.",
    };
  } catch {
    return { ok: false, message: "Das Lagerpasswort konnte nicht gespeichert werden." };
  }
}
