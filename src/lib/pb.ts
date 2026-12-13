import PocketBase from "pocketbase";

export const PB_INTERNAL_URL = process.env.PB_INTERNAL_URL || process.env.NEXT_PUBLIC_PB_URL || "http://localhost:8090";

export const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET || "";

/** Eigener AuthStore je Aufruf, auch für öffentliche Abfragen. */
export function pbRequest(cookieHeader = ""): PocketBase {
  const pb = new PocketBase(PB_INTERNAL_URL);
  pb.autoCancellation(false);
  if (cookieHeader) {
    pb.authStore.loadFromCookie(cookieHeader);
  }
  return pb;
}
