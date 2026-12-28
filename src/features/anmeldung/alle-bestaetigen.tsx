"use client";

import { Check } from "lucide-react";
import { useAktion } from "@/components/edit/aktion";
import { Button } from "@/components/ui/button";
import { bestaetigen } from "./actions";

export function AlleBestaetigen({ lagerId, anzahl }: { lagerId: string; anzahl: number }) {
  const { laeuft, los } = useAktion();
  const text = anzahl === 1 ? "1 Anmeldung" : `${anzahl} Anmeldungen`;
  return <Button variant="outline" className="bg-white" disabled={laeuft} onClick={() => los(() => bestaetigen(lagerId), `${text} definitiv zusagen? Jede Familie bekommt eine Mail.`)}><Check /> {anzahl} bestätigen</Button>;
}
