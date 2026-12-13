import { isIP } from "node:net";
import PocketBase from "pocketbase";

export const PB_INTERNAL_URL = process.env.PB_INTERNAL_URL || process.env.NEXT_PUBLIC_PB_URL || "http://localhost:8090";

export const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET || "";

// Nur Cloudflare setzt diesen Header am Tunnel. Keine vom Client wählbaren Ersatzheader an PB weitergeben.
export function loginHeader(headers: Pick<Headers, "get">): Record<string, string> {
  const ip = headers.get("cf-connecting-ip")?.trim();
  return ip && isIP(ip) ? { "CF-Connecting-IP": ip } : {};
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
