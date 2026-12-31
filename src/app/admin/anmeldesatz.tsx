import type { anmeldestand } from "@/features/planung/stand";
import { cn } from "@/lib/utils";

const FARBE = {
  aus: "border-ink/10 bg-white text-muted", zu: "border-ink/10 bg-white text-ink", fehlt: "border-amber-300 bg-amber-50 text-amber-950",
  geplant: "border-emerald-200 bg-emerald-50 text-emerald-900", offen: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

/** Der Stand der Online-Anmeldung in einem Satz, überall gleich (features/planung/stand.ts). */
export const Anmeldesatz = ({ stand, children }: { stand: ReturnType<typeof anmeldestand>; children?: React.ReactNode }) => (
  <div className={cn("mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border px-5 py-3.5 font-bold", FARBE[stand.art])}><p className="min-w-0 flex-1 basis-56">{stand.text}</p>{children}</div>
);
