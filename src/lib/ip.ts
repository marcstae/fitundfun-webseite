import { isIP } from "node:net";

// Nur Cloudflare setzt diesen Header am Tunnel. Keine vom Client wählbaren Ersatzheader an PB weitergeben.
export function loginHeader(headers: Pick<Headers, "get">): Record<string, string> {
  const ip = headers.get("cf-connecting-ip")?.trim();
  return ip && isIP(ip) ? { "CF-Connecting-IP": ip } : {};
}

/**
 * Schlüssel für Zählgrenzen. Bei IPv6 bekommt ein Anschluss ein ganzes Netz (meist /56) und wählt die Adresse darin frei:
 * Je Adresse gezählt, wäre jede Grenze wirkungslos.
 */
export function netz(ip: string): string {
  if (isIP(ip) !== 6 || ip.includes(".")) return ip;
  const [vorn, hinten = []] = ip.toLowerCase().split("::").map((teil) => teil.split(":").filter(Boolean));
  const alle = [...vorn, ...Array<string>(8 - vorn.length - hinten.length).fill("0"), ...hinten];
  return alle.map((teil) => teil.padStart(4, "0")).join("").slice(0, 14);
}

export function clientIp(requestHeaders: Pick<Headers, "get">): string {
  // CF-Connecting-IP setzt Cloudflare selbst; verlässlich, weil die Website nur über den
  // Cloudflare Tunnel erreichbar ist (Ports nicht im Heimnetz, siehe docker-compose.yml).
  // X-Real-IP und X-Forwarded-For sind client-kontrollierbar und dienen nur als Fallback.
  return (
    requestHeaders.get("cf-connecting-ip")?.trim() ||
    requestHeaders.get("x-real-ip")?.trim() ||
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}
