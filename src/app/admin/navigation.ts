import { Archive, BookUser, CalendarDays, ChartColumn, DatabaseBackup, Globe, House, LayoutDashboard, Link2, Mail, MountainSnow, Settings, type LucideIcon } from "lucide-react";
import { INHALTSSEITEN_BEREICHE } from "@/features/inhalte/inhaltsseiten";
import type { LagerRecord } from "@/lib/pb-types";
import { lagerPfad } from "@/lib/pfade";

export type Punkt = { href: string; label: string; icon: LucideIcon; exact?: boolean; status?: LagerRecord["status"] };
export type Menuelager = Pick<LagerRecord, "id" | "jahr" | "status">;

const seite = Object.fromEntries(INHALTSSEITEN_BEREICHE.map((b) => [b.key, b])) as Record<string, { key: string; label: string }>;
const inhalt = (key: string, icon: LucideIcon): Punkt => ({ href: `/admin/inhaltsseiten/${key}`, label: seite[key].label, icon });

/**
 * Die Lagerleitung denkt in Lagern, darum stehen sie selbst im Menü (E-50). Was zu einem Lager gehört, ist dort ein Reiter
 * (lager/[id]/(reiter)). Hier steht sonst nur, was für alle Lager gilt.
 */
export const navigation = (lager: Menuelager[]): { titel: string; punkte: Punkt[] }[] => [
  { titel: "", punkte: [{ href: "/admin", label: "Übersicht", icon: LayoutDashboard, exact: true }] },
  {
    titel: "Lager",
    punkte: [
      ...lager.map(({ id, jahr, status }) => ({ href: lagerPfad(id), label: `Lager ${jahr}`, icon: MountainSnow, status })),
      { href: "/admin/lager", label: "Alle Lager", icon: CalendarDays },
    ],
  },
  {
    titel: "Website",
    punkte: [
      { href: "/admin/website", label: "Startseite", icon: Globe },
      inhalt("lagerhaus", House),
      inhalt("archiv", Archive),
      inhalt("links", Link2),
      inhalt("kontakt", Mail),
    ],
  },
  {
    titel: "Verwaltung",
    punkte: [
      { href: "/admin/adressen", label: "Adressbuch", icon: BookUser },
      { href: "/admin/statistik", label: "Statistik", icon: ChartColumn },
      { href: "/admin/konto", label: "Konto", icon: Settings },
      { href: "/admin/backups", label: "Backups", icon: DatabaseBackup },
    ],
  },
];
