"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

let vorherigeSeite: string | null = null;

/** Meldet jeden Seitenaufruf an /api/statistik (ohne Cookies, siehe lib/statistik). */
export function StatistikBeacon() {
  const pfad = usePathname();
  useEffect(() => {
    if (/^\/(admin|login|e2e)(\/|$)/.test(pfad)) return;
    // Erster Aufruf: woher der Browser kam. Wechsel innerhalb der Website laden keine Seite neu,
    // document.referrer bliebe stehen; die vorherige Seite zeigt dem Server «intern».
    const referrer = vorherigeSeite ?? document.referrer;
    // ?alt=1: über die alte Adresse gekommen (Cloudflare-Weiterleitung). Mitsenden und aus der Adresszeile nehmen.
    const url = new URL(location.href);
    const alt = url.searchParams.has("alt");
    if (alt) {
      url.searchParams.delete("alt");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
    vorherigeSeite = location.href;
    navigator.sendBeacon?.("/api/statistik", JSON.stringify({ pfad, referrer, alt }));
  }, [pfad]);
  return null;
}
