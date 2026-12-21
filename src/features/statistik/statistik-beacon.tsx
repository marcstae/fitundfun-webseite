"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { verweis } from "./linkquelle";

let vorherigeSeite: string | null = null;

/** Meldet jeden Seitenaufruf an /api/statistik (ohne Cookies, siehe erfassung.ts). */
export function StatistikBeacon() {
  const pfad = usePathname();
  useEffect(() => {
    if (/^\/(admin|login|e2e)(\/|$)/.test(pfad)) return;
    // Erster Aufruf: woher der Browser kam. Wechsel innerhalb der Website laden keine Seite neu,
    // document.referrer bliebe stehen; die vorherige Seite zeigt dem Server «intern».
    const referrer = vorherigeSeite ?? verweis(document.referrer);
    const url = new URL(location.href);
    const alt = url.searchParams.has("alt");
    if (alt) {
      url.searchParams.delete("alt");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
    vorherigeSeite = location.origin;
    navigator.sendBeacon?.("/api/statistik", JSON.stringify({ pfad, referrer, alt }));
  }, [pfad]);
  return null;
}
