import PocketBase from "pocketbase";

export const PB_INTERNAL_URL = process.env.PB_INTERNAL_URL || process.env.NEXT_PUBLIC_PB_URL || "http://localhost:8090";

export const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET || "";

/** Eigene Schnittstellen in PocketBase, die nur der Webserver aufrufen darf (nurWebsite in pb_hooks/zugang.js). */
export function pbWebsite(pfad: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("X-Website-Schluessel", process.env.REVALIDATE_SECRET || "");
  return fetch(PB_INTERNAL_URL + pfad, { cache: "no-store", ...init, headers });
}

/** Eigener AuthStore je Aufruf, auch für öffentliche Abfragen. */
export function pbRequest(cookieHeader = ""): PocketBase {
  const pb = new PocketBase(PB_INTERNAL_URL);
  pb.autoCancellation(false);
  if (cookieHeader) {
    pb.authStore.loadFromCookie(cookieHeader);
  }
  return pb;
}
