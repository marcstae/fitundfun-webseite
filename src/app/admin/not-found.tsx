import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Innerhalb des Cockpits, damit das Menü stehen bleibt. */
export default function NichtGefunden() {
  return (
    <div>
      <h1 className="camp-display text-4xl text-ink sm:text-5xl">Nicht gefunden</h1>
      <p className="mt-3 font-semibold text-muted">Das gibt es nicht mehr, vielleicht wurde es gelöscht.</p>
      <Button asChild className="mt-6"><Link href="/admin">Zur Übersicht</Link></Button>
    </div>
  );
}
