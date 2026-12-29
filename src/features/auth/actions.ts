"use server";

import { cookies, headers } from "next/headers";
import { clientIp, loginHeader } from "@/lib/ip";
import { pbRequest } from "@/lib/pb";
import { zuViele } from "@/lib/zaehler";
import { sitzungskonto } from "./sitzung";

async function sitzungSetzen(token: string) {
  const h = await headers();
  const lokal = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h.get("host") || "");
  (await cookies()).set("pb_auth", JSON.stringify({ token }), {
    httpOnly: true,
    secure: !lokal || h.get("x-forwarded-proto") === "https",
    sameSite: "lax",
    path: "/",
    maxAge: token ? 7 * 86400 : 0,
  });
}

export async function anmelden(email: string, passwort: string) {
  if (typeof email !== "string" || typeof passwort !== "string" || !email || !passwort) return null;
  // PocketBase zählt je einzelne Adresse, das genügt bei IPv6 nicht.
  if (zuViele("login", clientIp(await headers()), 30)) return null;
  try {
    const { token, record } = await pbRequest().collection("users").authWithPassword(email, passwort, {
      headers: loginHeader(await headers()),
    });
    if (record.rolle !== "editor") return null;
    await sitzungSetzen(token);
    return { einrichtung: !!record.muss_passwort_aendern };
  } catch {
    return null;
  }
}

export async function abmelden() {
  await sitzungSetzen("");
}

export async function sitzungErneuern() {
  const pb = pbRequest((await cookies()).toString());
  const konto = await sitzungskonto(pb);
  if (konto?.rolle !== "editor") return null;
  await sitzungSetzen(pb.authStore.token);
  return { einrichtung: !!konto.muss_passwort_aendern };
}

export async function adminPasswortAendern(alt: string, neu: string, wiederholt: string) {
  if (typeof alt !== "string" || !alt || typeof neu !== "string" || neu.length < 8 || neu !== wiederholt) return false;
  const pb = pbRequest((await cookies()).toString());
  const konto = await sitzungskonto(pb);
  if (konto?.rolle !== "editor") return false;
  try {
    await pb.collection("users").update(konto.id, {
      oldPassword: alt, password: neu, passwordConfirm: wiederholt, muss_passwort_aendern: false,
    });
  } catch {
    return false;
  }
  await abmelden();
  return true;
}
