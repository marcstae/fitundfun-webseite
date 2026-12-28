"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FileText, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { alleSenden, entwuerfeErstellen, entwurfLoeschen, neuBerechnen, senden, statusSetzen, type Antwort } from "./actions";

/** Aktion mit Rückfrage und Meldung. Während sie läuft, ist der Knopf gesperrt: kein Doppelklick. */
export function useAktion() {
  const [laeuft, start] = useTransition();
  const los = (aktion: () => Promise<Antwort>, frage?: string, danach?: () => void) => {
    if (frage && !window.confirm(frage)) return;
    start(async () => {
      try {
        const { ok, meldung } = await aktion();
        if (ok) { toast.success(meldung); danach?.(); } else toast.error(meldung, { duration: 12000 });
      } catch {
        toast.error("Keine Verbindung. Bitte die Seite neu laden und den Stand prüfen.");
      }
    });
  };
  return { laeuft, los };
}

export function EntwuerfeErstellen({ lagerId, anzahl }: { lagerId: string; anzahl: number }) {
  const { laeuft, los } = useAktion();
  return <Button variant="outline" className="bg-white" disabled={laeuft} onClick={() => los(() => entwuerfeErstellen(lagerId))}><FilePlus2 /> {anzahl === 1 ? "1 Entwurf erstellen" : `${anzahl} Entwürfe erstellen`}</Button>;
}

export function AlleSenden({ lagerId, anzahl }: { lagerId: string; anzahl: number }) {
  const { laeuft, los } = useAktion();
  const text = anzahl === 1 ? "1 Rechnung" : `${anzahl} Rechnungen`;
  return <Button disabled={laeuft} onClick={() => los(() => alleSenden(lagerId), `${text} jetzt per E-Mail verschicken?`)}><Send /> {text} senden</Button>;
}

export function BezahltHaken({ id, bezahlt, name }: { id: string; bezahlt: boolean; name: string }) {
  const { laeuft, los } = useAktion();
  return (
    <label className="grid min-h-14 w-14 shrink-0 cursor-pointer place-items-center self-stretch border-r border-ink/[0.07] hover:bg-accent/5">
      <input type="checkbox" aria-label={`Bezahlt, ${name}`} title="Bezahlt" checked={bezahlt} disabled={laeuft} onChange={() => los(() => statusSetzen(id, bezahlt ? "gesendet" : "bezahlt"))} className="size-6 accent-[var(--color-accent)]" />
    </label>
  );
}

/** Schritte auf der Seite einer Rechnung. `gesperrt`: Zuerst speichern, sonst ginge der alte Stand hinaus. */
export function Schritte({ id, status, fehlt, gesperrt = false, email }: { id: string; status: "entwurf" | "gesendet" | "bezahlt" | "storniert"; fehlt?: string; gesperrt?: boolean; email: string }) {
  const { laeuft, los } = useAktion();
  const router = useRouter();
  if (status === "storniert") return null;
  if (status === "entwurf") return (
    <div className="flex flex-wrap items-center gap-2">
      <Button disabled={laeuft || gesperrt || !!fehlt} onClick={() => los(() => senden(id), `Rechnung an ${email} senden?`)}><Send /> Senden</Button>
      {fehlt || gesperrt ? null : <Button asChild variant="outline" className="bg-white"><a href={`/api/pdf/rechnungen/${id}`} target="_blank"><FileText /> Vorschau</a></Button>}
      <Button variant="outline" className="bg-white" disabled={laeuft || gesperrt} onClick={() => los(() => neuBerechnen(id), "Aus Anmeldung und Tarifen neu berechnen? Deine Änderungen an dieser Rechnung gehen verloren.")}>Neu berechnen</Button>
      <Button variant="ghost" disabled={laeuft} onClick={() => los(() => entwurfLoeschen(id), "Diesen Entwurf löschen?", () => router.push("/admin/rechnungen"))}>Löschen</Button>
      {gesperrt || fehlt ? <p className="w-full text-sm font-semibold text-red-800">{gesperrt ? "Zuerst speichern." : fehlt}</p> : null}
    </div>
  );
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant={status === "bezahlt" ? "outline" : "default"} disabled={laeuft} onClick={() => los(() => statusSetzen(id, status === "bezahlt" ? "gesendet" : "bezahlt"))}>{status === "bezahlt" ? "Doch nicht bezahlt" : "Bezahlt"}</Button>
      {status === "gesendet" ? <Button variant="outline" className="bg-white" disabled={laeuft} onClick={() => los(() => statusSetzen(id, "storniert"), "Diese Rechnung stornieren? Die Familie bekommt keine Mail. Danach lässt sich eine neue Rechnung erstellen.")}>Stornieren</Button> : null}
    </div>
  );
}
