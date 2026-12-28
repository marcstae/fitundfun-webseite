"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { blattVersatz } from "@/lib/utils";

export function SiteChrome({
  aktuellesJahr,
  lagerZeitraum,
  children,
}: {
  aktuellesJahr: number | null;
  lagerZeitraum: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const admin = pathname === "/admin" || pathname.startsWith("/admin/");
  const start = useRef<React.Touch | null>(null);
  const router = useRouter();

  useEffect(() => {
    // Zurück aus einem geschützten Dokument (Back-Forward-Cache) zeigt sonst noch den gesperrten Stand.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) router.refresh();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [router]);

  useEffect(() => {
    // iPhone-Safari rechnet nach dem Schliessen der Tastatur bei klebenden Leisten («Weiter», «Speichern») noch mit
    // der alten Lage: Der Tipp trifft, was darunter liegt. Ein Scroll-Ruck um einen Pixel stellt das richtig.
    // Zweimal, weil die Tastatur je nach Gerät verschieden schnell verschwindet.
    const ruck = () => {
      if (document.activeElement?.matches("input:not([type=radio], [type=checkbox]), textarea, [contenteditable=true]")) return;
      for (const top of [1, -1]) scrollBy({ top, behavior: "instant" });
    };
    const onFocusOut = () => {
      if (matchMedia("(pointer: coarse)").matches) for (const ms of [350, 800]) setTimeout(ruck, ms);
    };
    document.addEventListener("focusout", onFocusOut);
    return () => document.removeEventListener("focusout", onFocusOut);
  }, []);

  if (admin) return <main className="min-h-dvh bg-sand">{children}</main>;

  // Nur auf der bildschirmfüllenden Startseite geben die beiden Knöpfe beim Hochwischen nach.
  function loslassen(event: React.TouchEvent<HTMLElement>) {
    start.current = null;
    event.currentTarget.style.removeProperty("--wisch");
  }
  const wischen = {
    onTouchStart(event: React.TouchEvent<HTMLElement>) {
      if (event.touches.length !== 1 || document.documentElement.scrollHeight > innerHeight ||
          !matchMedia("(width < 40rem) and (prefers-reduced-motion: no-preference)").matches) {
        return loslassen(event);
      }
      start.current = event.touches[0];
    },
    onTouchMove(event: React.TouchEvent<HTMLElement>) {
      if (!start.current) return;
      const { clientX, clientY } = event.touches[0];
      const dy = clientY - start.current.clientY;
      const dx = clientX - start.current.clientX;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
      if (dy >= -Math.abs(dx)) return loslassen(event);
      event.currentTarget.style.setProperty("--wisch", `${blattVersatz(dy)}px`);
    },
    onTouchEnd: loslassen,
    onTouchCancel: loslassen,
  };

  return (
    <>
      <SiteHeader aktuellesJahr={aktuellesJahr} lagerZeitraum={lagerZeitraum} />
      <main className="flex-1" {...(pathname === "/" && wischen)}>{children}</main>
    </>
  );
}
