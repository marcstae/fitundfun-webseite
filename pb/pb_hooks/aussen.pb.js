/// <reference path="../pb_data/types.d.ts" />
// Von aussen gibt PocketBase nur Dateien heraus (Bilder und Video der Website). Alles andere, auch das Dashboard unter
// /_/ und die Anmeldung, läuft intern über den Webserver oder einen SSH-Tunnel. Unbekannte Hostnamen gelten als aussen.
routerUse((e) => {
  const { host, method, url } = e.request;
  const intern = /^(pb|localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const datei = ["GET", "HEAD"].includes(method) && (url.path === "/api/health" || url.path.startsWith("/api/files/"));
  if (!intern && !datei) throw new NotFoundError();
  return e.next();
});
