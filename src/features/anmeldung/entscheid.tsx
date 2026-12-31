"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Check, Pencil, Undo2 } from "lucide-react";
import { useAktion } from "@/components/edit/aktion";
import { Entscheidleiste, LEISTE_HAUPTKNOPF, LEISTE_KNOPF } from "@/components/edit/entscheidleiste";
import { Button } from "@/components/ui/button";
import { bestaetigen, statusSetzen } from "./actions";

/** Was mit der Anmeldung geschieht. Nach dem Bestätigen folgt gleich die nächste, die noch wartet. */
export function Entscheid({ id, stand, zeitraum, status, bestaetigt, email, weiter: ziel }: {
  id: string; stand: string; zeitraum: string; status: "angemeldet" | "storniert"; bestaetigt: boolean; email: string; /** Seite nach dem Entscheid: die nächste, die wartet, sonst die Liste. */ weiter: string;
}) {
  const { laeuft, los } = useAktion();
  const router = useRouter();
  const wartet = status === "angemeldet" && !bestaetigt;
  const weiter = () => router.push(ziel);
  if (status === "storniert") return <Button variant="success" disabled={laeuft} onClick={() => los(() => statusSetzen(id, stand, "angemeldet"))}><Undo2 /> Wieder anmelden</Button>;
  const knoepfe = <>
    <Button variant="dangerOutline" className={LEISTE_KNOPF} disabled={laeuft} onClick={() => los(() => statusSetzen(id, stand, "storniert"), "Diese Anmeldung stornieren?\n\nSie bleibt gespeichert und lässt sich wieder aktivieren. Die Familie bekommt keine Mail.", wartet ? weiter : undefined)}><Ban /> Stornieren</Button>
    <Button asChild variant="outline" className={LEISTE_KNOPF}><Link href="?aendern=1"><Pencil /> Ändern</Link></Button>
  </>;
  // Eine Leiste braucht es nur, solange etwas zu entscheiden ist. Danach stehen die Knöpfe ruhig oben beim Titel.
  return wartet ? (
    <Entscheidleiste hinweis={<>Zusage geht an <span className="font-semibold text-ink">{email}</span></>}>
      {knoepfe}
      <Button variant="success" className={LEISTE_HAUPTKNOPF} disabled={laeuft || !zeitraum} onClick={() => los(() => bestaetigen(id, stand, zeitraum), undefined, weiter)}><Check /> Bestätigen</Button>
    </Entscheidleiste>
  ) : <div className="flex flex-wrap gap-2">{knoepfe}</div>;
}
