import type PocketBase from "pocketbase";
import { after, NextRequest, NextResponse } from "next/server";
import {
  FAMILY_ACCESS_COOKIE,
  familyCookieOptionen,
  familyPocketBase,
  mitFamilienkonto,
  hasFamilyAccess,
} from "@/features/auth/family-access";
import { pbRequest, PB_INTERNAL_URL } from "@/lib/pb";
import { erfassen, zaehltDownload } from "@/features/statistik/erfassung";
import type { DokumentRecord, LagerRecord } from "@/lib/pb-types";
import { contentDisposition } from "./links";

interface RouteParams {
  params: Promise<{ collection: string; id: string; path: string[] }>;
}

const ALLOWED = new Set(["dokumente", "dokumente_intern"]);

const notFound = () => new NextResponse("Nicht gefunden", { status: 404 });

// Der Dateiname im Pfad ist nur Kosmetik: Ein verschickter Link bleibt gültig,
// auch wenn die Lagerleitung später eine überarbeitete Fassung hochlädt.
export async function download(req: NextRequest, { params }: RouteParams) {
  const { collection, id } = await params;
  if (!ALLOWED.has(collection) || !/^[a-z0-9]{15}$/.test(id)) return notFound();

  // Editor-Sitzung zuerst (auch für Entwürfe), danach die Freischaltung mit Lagerpasswort.
  const session = pbRequest(req.headers.get("cookie") || "");
  const readers: (() => Promise<PocketBase>)[] = [];
  if (session.authStore.isValid) readers.push(async () => session);
  // Öffentliche Dokumente auch als Gast: Seit PocketBase 0.42 gibt ein ungültig gewordenes
  // Admin-Token 401 statt der Gastsicht.
  readers.push(async () => pbRequest());
  const zugang = req.cookies.get(FAMILY_ACCESS_COOKIE)?.value;
  const familieOk = await hasFamilyAccess(zugang);
  if (familieOk) readers.push(familyPocketBase);

  for (const reader of readers) {
    let pb: PocketBase;
    let record: DokumentRecord;
    try {
      pb = await reader();
      record = await pb.collection("dokumente").getOne<DokumentRecord>(id);
    } catch {
      continue;
    }
    const response = await stream(pb, record);
    // Hier, nicht im Browser: Links aus Mails öffnen die Datei, ohne je eine Seite zu laden.
    if (response.ok && zaehltDownload(req.method, req.headers.get("range"))) {
      after(() => erfassen(req.headers, {
        typ: "download", sammlung: record.sensibel ? "dokumente_intern" : "dokumente",
        dokument: record.id, pfad: req.nextUrl.pathname, alt: req.nextUrl.searchParams.has("alt"),
      }));
    }
    // Zugang bei jeder Nutzung um die maximale Dauer verlängern: Wer regelmässig Dokumente
    // öffnet, muss das Lagerpasswort erst nach einem Passwortwechsel wieder eingeben.
    if (record.sensibel && familieOk && zugang && response.ok) {
      response.cookies.set(FAMILY_ACCESS_COOKIE, zugang, familyCookieOptionen(req.headers.get("x-forwarded-proto")));
    }
    return response;
  }

  return familyGate(id, req.nextUrl);
}

/** Ohne Freischaltung zur Abfrage des Lagerpassworts; danach geht es direkt zur Datei weiter. */
async function familyGate(id: string, { pathname, searchParams }: NextRequest["nextUrl"]) {
  try {
    const record = await mitFamilienkonto((pb) =>
      pb
        .collection("dokumente")
        .getOne<DokumentRecord & { expand?: { lager?: LagerRecord } }>(id, { expand: "lager" })
    );
    const jahr = record.expand?.lager?.jahr;
    if (record.sensibel && jahr) {
      const params = new URLSearchParams({ weiter: pathname });
      if (searchParams.has("alt")) params.set("alt", "1");
      return new NextResponse(null, {
        status: 303,
        headers: { Location: `/lager/${jahr}?${params}#dokumente` },
      });
    }
  } catch {
    // Unbekanntes oder nicht veröffentlichtes Dokument.
  }
  return notFound();
}

async function stream(pb: PocketBase, record: DokumentRecord) {
  // Datei von PocketBase durchreichen, damit PB-URL und Token nicht beim Browser landen.
  // Token nur mit Anmeldung (Editor oder Familienkonto); öffentliche Dateien brauchen keins.
  const token = pb.authStore.isValid ? await pb.files.getToken().catch(() => "") : "";
  const url = `${PB_INTERNAL_URL}/api/files/dokumente/${record.id}/${encodeURIComponent(record.datei)}${token ? `?token=${token}` : ""}`;
  const upstream = await fetch(url);
  if (!upstream.ok || !upstream.body) {
    return new NextResponse("Datei nicht verfügbar", { status: 502 });
  }

  const extension = record.datei.toLowerCase().endsWith(".docx") ? ".docx" : ".pdf";
  return new NextResponse(upstream.body, {
    status: 200,
    headers: {
      "Content-Type":
        upstream.headers.get("Content-Type") ||
        (extension === ".docx"
          ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          : "application/pdf"),
      "Content-Disposition": contentDisposition(`${record.name}${extension}`),
      "Cache-Control": "private, max-age=0",
    },
  });
}
