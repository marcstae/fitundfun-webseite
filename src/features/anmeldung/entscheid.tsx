"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Check, Pencil, Undo2 } from "lucide-react";
import { useAktion } from "@/components/edit/aktion";
import { Button } from "@/components/ui/button";
import { bestaetigen, statusSetzen } from "./actions";

/** Was mit der Anmeldung geschieht. Nach dem Bestätigen folgt gleich die nächste, die noch wartet. */
export function Entscheid({ id, stand, status, bestaetigt, email, naechste, liste }: {
  id: string; stand: string; status: "angemeldet" | "storniert"; bestaetigt: boolean; email: string; naechste: string | null; liste: string;
}) {
  const { laeuft, los } = useAktion();
  const router = useRouter();
  const wartet = status === "angemeldet" && !bestaetigt;
  const weiter = () => router.push(naechste ? `/admin/anmeldungen/${naechste}` : liste);
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-ink/10 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(14,28,48,0.10)] sm:bottom-4 sm:mx-0 sm:rounded-2xl sm:border sm:px-5">
      <div className="flex flex-wrap items-center gap-2">
        {wartet ? <p className="w-full wrap-anywhere text-sm text-muted sm:w-auto sm:flex-1">Zusage geht an <span className="font-semibold text-ink">{email}</span></p> : <span className="hidden flex-1 sm:block" />}
        {status === "storniert" ? (
          <Button variant="success" className="flex-1 sm:flex-none" disabled={laeuft} onClick={() => los(() => statusSetzen(id, stand, "angemeldet"))}><Undo2 /> Wieder anmelden</Button>
        ) : (
          <>
            <Button variant="dangerOutline" className="flex-1 px-3 sm:flex-none sm:px-5" disabled={laeuft} onClick={() => los(() => statusSetzen(id, stand, "storniert"), "Diese Anmeldung stornieren?\n\nSie bleibt gespeichert und lässt sich wieder aktivieren. Die Familie bekommt keine Mail.", wartet ? weiter : undefined)}><Ban /> Stornieren</Button>
            <Button asChild variant="outline" className="flex-1 bg-white px-3 sm:flex-none sm:px-5"><Link href={`/admin/anmeldungen/${id}?aendern=1`}><Pencil /> Ändern</Link></Button>
            {wartet ? <Button variant="success" className="w-full sm:w-auto sm:px-8" disabled={laeuft} onClick={() => los(() => bestaetigen(id, stand), undefined, weiter)}><Check /> Bestätigen</Button> : null}
          </>
        )}
      </div>
    </div>
  );
}
