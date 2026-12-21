import { websiteErneuern } from "@/lib/cache";
import { istEditor, sitzungskonto } from "@/features/auth/sitzung";
import { pbRequest, PB_INTERNAL_URL } from "@/lib/pb";
import { siteUrl } from "@/lib/site";

type Kontext = { params: Promise<{ pfad: string[] }> };

// Nur die vom Cockpit benötigten Operationen. Weder Zielhost noch Header vom Browser übernehmen.
async function cockpit(req: Request, { params }: Kontext) {
  const { pfad } = await params;
  const [art, id, aktion] = pfad;
  const methode = req.method;
  if (methode !== "GET") {
    if (req.headers.get("origin") !== siteUrl() || req.headers.get("x-cockpit") !== "1") {
      return new Response(null, { status: 403 });
    }
  }
  const pb = pbRequest(req.headers.get("cookie") || "");
  try {
    if (!istEditor(await sitzungskonto(pb))) return new Response(null, { status: 401 });
  } catch {
    return new Response(null, { status: 503 });
  }

  let ziel: string;
  if (art === "backup") {
    const datei = id && id.length <= 200 && /^[^./\\\x00-\x1f][^/\\\x00-\x1f]*\.zip$/i.test(id) && !id.includes("..");
    const erlaubt = (pfad.length === 1 && ["GET", "POST"].includes(methode))
      || (pfad.length === 2 && ((id === "hochladen" && methode === "POST") ||
          (id === "zeitplan" && methode === "PUT") || (datei && ["GET", "DELETE"].includes(methode))))
      || (pfad.length === 3 && datei && aktion === "wiederherstellen" && methode === "POST");
    if (!erlaubt) return new Response(null, { status: 404 });
    ziel = "/api/" + pfad.map(encodeURIComponent).join("/");
    if (datei && methode === "GET") ziel += "?token=" + encodeURIComponent(await pb.files.getToken());
  } else {
    if (pfad.length > 2 || (pfad.length === 2 && !/^[a-z0-9]{15}$/.test(id))) return new Response(null, { status: 400 });
    if (art === "sortieren" && !id && methode === "POST") ziel = "/api/cockpit/sortieren";
    else if (art === "lager" && id && methode === "POST") ziel = "/api/cockpit/lager/" + id;
    else if (art === "archivfotos" && ((!id && methode === "POST") || (id && methode === "DELETE"))) {
      ziel = "/api/collections/archivfotos/records" + (id ? "/" + id : "");
    }
    else if (["kontakte", "kontaktgruppen", "links", "dokumente", "seiten", "einstellungen", "lager"].includes(art)
        && ((!id && methode === "POST") || (id && methode === "PATCH" && art !== "lager") ||
          (id && methode === "DELETE" && !["seiten", "einstellungen"].includes(art)))) {
      ziel = "/api/collections/" + art + "/records" + (id ? "/" + id : "");
    } else return new Response(null, { status: 404 });
  }

  // Uploads und Backup-Zips durchreichen, ohne sie im Node-Prozess zu puffern.
  const headers = new Headers({ Authorization: pb.authStore.token });
  const typ = req.headers.get("content-type");
  if (typ) headers.set("Content-Type", typ);
  const init: RequestInit & { duplex: "half" } = {
    method: methode, body: req.body, duplex: "half", headers, redirect: "error", cache: "no-store",
  };
  const antwort = await fetch(PB_INTERNAL_URL + ziel, init);
  if (antwort.ok && art !== "backup") websiteErneuern();
  const ausgabe = new Headers({ "Cache-Control": "private, no-store" });
  for (const key of ["content-type", "content-disposition", "content-length"]) {
    const wert = antwort.headers.get(key);
    if (wert && (key !== "content-length" || !antwort.headers.has("content-encoding"))) ausgabe.set(key, wert);
  }
  return new Response(antwort.body, { status: antwort.status, headers: ausgabe });
}

export { cockpit as POST, cockpit as PATCH, cockpit as DELETE, cockpit as PUT, cockpit as GET };
