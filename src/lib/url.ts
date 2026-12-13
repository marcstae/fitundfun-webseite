export function isValidHttpUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function youtubeId(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1) || null;
    if (u.hostname.endsWith("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      const m = u.pathname.match(/\/(embed|shorts|v)\/([\w-]+)/);
      if (m) return m[2];
    }
  } catch {
    const m = url.match(/([\w-]{11})/);
    if (m) return m[1];
  }
  return null;
}

/** Öffentliche Datei-URL (nur für nicht-protected Felder). */
export function publicFileUrl(collection: string, id: string, filename: string): string {
  const PB_URL = process.env.NEXT_PUBLIC_PB_URL || "http://localhost:8090";
  return `${PB_URL}/api/files/${collection}/${id}/${filename}`;
}
