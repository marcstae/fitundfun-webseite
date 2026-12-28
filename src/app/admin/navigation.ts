import {
  Archive, CalendarDays, ChartColumn, ClipboardList, DatabaseBackup, Globe, House, LayoutDashboard, Link2, Mail, ReceiptText, Send, Settings,
  SlidersHorizontal, type LucideIcon,
} from "lucide-react";
import { INHALTSSEITEN_BEREICHE } from "@/features/inhalte/inhaltsseiten";

export type Punkt = { href: string; label: string; icon: LucideIcon; exact?: boolean };

const seite = Object.fromEntries(INHALTSSEITEN_BEREICHE.map((b) => [b.key, b])) as Record<string, { key: string; label: string }>;
const inhalt = (key: string, icon: LucideIcon): Punkt => ({ href: `/admin/inhaltsseiten/${key}`, label: seite[key].label, icon });

/**
 * Feste Gruppen nach Aufgabe, alles mit einem Klick erreichbar (E-05): Was die Lagerleitung mit den Familien
 * abwickelt, was auf der Website steht und was den Betrieb betrifft. Ein neuer Bereich braucht hier eine Zeile.
 */
export const NAVIGATION: { titel: string; punkte: Punkt[] }[] = [
  { titel: "", punkte: [{ href: "/admin", label: "Übersicht", icon: LayoutDashboard, exact: true }] },
  {
    titel: "Lagerbetrieb",
    punkte: [
      { href: "/admin/anmeldungen", label: "Anmeldungen", icon: ClipboardList },
      { href: "/admin/rechnungen", label: "Rechnungen", icon: ReceiptText },
      { href: "/admin/emails", label: "E-Mails", icon: Send },
      { href: "/admin/einstellungen", label: "Einstellungen", icon: SlidersHorizontal },
    ],
  },
  {
    titel: "Website",
    punkte: [
      { href: "/admin/lager", label: "Lager & Dokumente", icon: CalendarDays },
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
      { href: "/admin/statistik", label: "Statistik", icon: ChartColumn },
      { href: "/admin/konto", label: "Konto", icon: Settings },
      { href: "/admin/backups", label: "Backups", icon: DatabaseBackup },
    ],
  },
];
