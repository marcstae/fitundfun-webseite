"use client";
import * as React from "react";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ExternalLink, LogOut, Menu } from "lucide-react";
import { abmelden, sitzungErneuern } from "@/features/auth/actions";
import { cn } from "@/lib/utils";
import { LagerMarke } from "./marke";
import { navigation, type Menuelager, type Punkt } from "./navigation";

export function AdminShell({
  email,
  erneuern,
  lager,
  children,
}: {
  email: string;
  erneuern: boolean;
  /** Lager, an denen gerade gearbeitet wird. */
  lager: Menuelager[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  React.useEffect(() => {
    try { localStorage.removeItem("pocketbase_auth"); } catch {}
    if (erneuern) void sitzungErneuern();
  }, [erneuern]);

  const signOut = async () => {
    await abmelden();
    router.replace("/login");
    router.refresh();
  };

  const aktiv = ({ href, exact }: Punkt) => pathname === href || (!exact && pathname.startsWith(`${href}/`));
  const gruppen = navigation(lager);
  // Der erste Treffer zählt: «Lager 2028» vor «Alle Lager».
  const seite = gruppen.flatMap((gruppe) => gruppe.punkte).find(aktiv);
  // Auf dem Handy klappt das Menü nach jeder Wahl wieder zu.
  const [offen, setOffen] = React.useState(false);

  return (
    <div className="min-h-dvh bg-sand lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="border-b border-white/10 bg-navy-900 pt-[env(safe-area-inset-top)] text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:block lg:px-6 lg:pb-3 lg:pt-6">
          <Link href="/admin" className="whitespace-nowrap font-display text-lg uppercase tracking-tight sm:text-xl">
            fit<span className="text-accent-light">&amp;</span>fun Admin
          </Link>
          <div className="flex items-center gap-1 lg:mt-3">
            <Link
              href="/"
              target="_blank"
              className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap px-2 text-xs font-bold text-white/65 hover:text-white"
            >
              Website <span className="hidden sm:inline">ansehen</span> <ExternalLink className="size-3.5" />
            </Link>
            <button
              type="button"
              onClick={signOut}
              data-leave-guard
              className="inline-flex size-11 items-center justify-center rounded-lg text-white/65 hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Abmelden"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOffen(!offen)}
          aria-expanded={offen}
          aria-controls="admin-navigation"
          className="flex min-h-12 w-full items-center gap-3 border-t border-white/10 px-4 text-left text-sm font-bold sm:px-6 lg:hidden"
        >
          <Menu className="size-5 text-white/65" aria-hidden /> {seite?.label ?? "Menü"}
        </button>
        <nav
          id="admin-navigation"
          className={cn("flex-col gap-3 px-3 pb-4 lg:flex lg:gap-4 lg:px-4 lg:py-2", offen ? "flex" : "hidden")}
          aria-label="Admin-Navigation"
        >
          {gruppen.map((gruppe) => (
            <div key={gruppe.titel} role="group" aria-label={gruppe.titel || undefined} className={cn("grid gap-x-1 lg:grid-cols-1", gruppe.titel !== "Lager" && "grid-cols-2")}>
              {gruppe.titel ? (
                <p aria-hidden className="col-span-full px-3 pb-1 pt-1 text-xs font-semibold text-white/55">
                  {gruppe.titel}
                </p>
              ) : null}
              {gruppe.punkte.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOffen(false)}
                  aria-current={item === seite ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 min-w-0 items-center gap-2 rounded-xl px-2.5 text-sm font-bold transition lg:h-10 lg:gap-2.5 lg:px-3",
                    item === seite ? "bg-white text-ink" : "text-white/75 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <item.icon className="size-4 shrink-0" /> <span className="truncate">{item.label}</span>{item.status ? <LagerMarke status={item.status} className="ml-auto" /> : null}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="hidden border-t border-white/10 p-4 lg:mt-auto lg:block">
          <p className="truncate px-2 text-xs text-white/50">{email}</p>
          <button
            type="button"
            onClick={signOut}
            data-leave-guard
            className="mt-2 inline-flex h-10 w-full items-center gap-2 rounded-xl px-2 text-sm font-bold text-white/70 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-4" /> Abmelden
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-10 lg:py-10">
          {children}
        </div>
      </div>
    </div>
  );
}
