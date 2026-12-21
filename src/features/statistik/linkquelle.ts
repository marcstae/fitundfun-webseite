/** Nur die Domain bzw. App-Kennung an die Statistik senden. */
export function verweis(url: string) {
  if (!url) return "";
  try {
    const { protocol, hostname } = new URL(url);
    return hostname && ["http:", "https:", "android-app:"].includes(protocol) ? `${protocol}//${hostname}` : "";
  } catch {
    return "";
  }
}
