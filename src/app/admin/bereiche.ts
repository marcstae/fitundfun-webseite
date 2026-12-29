import { FileText, ListChecks, Mail, Receipt, Users } from "lucide-react";

/** Was es zu jedem Lager gibt. Reiter, Übersicht und Browser-Tab heissen überall gleich und stehen in dieser Reihenfolge. */
export const BEREICHE = {
  "": { titel: "Einrichten", icon: ListChecks },
  dokumente: { titel: "Dokumente", icon: FileText },
  anmeldungen: { titel: "Anmeldungen", icon: Users },
  rechnungen: { titel: "Rechnungen", icon: Receipt },
  emails: { titel: "E-Mail an Familien", icon: Mail },
} as const;
export type Bereich = keyof typeof BEREICHE;
