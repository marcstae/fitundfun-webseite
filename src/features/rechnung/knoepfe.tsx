"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Ban, Check, FilePlus2, FileText, RotateCcw, Send } from "lucide-react";
import { useAktion } from "@/components/edit/aktion";
import { Entscheidleiste, LEISTE_HAUPTKNOPF, LEISTE_KNOPF } from "@/components/edit/entscheidleiste";
import { Button } from "@/components/ui/button";
import { alleSenden, entwuerfeNachfuehren, neuBerechnen, neueRechnung, pruefen, senden, statusSetzen } from "./actions";

/** Führt die Entwürfe beim Öffnen nach, sobald es etwas nachzuführen gibt. Scheitert es, bleibt der Knopf. */
export function EntwuerfeNachfuehren({ lagerId, anzahl }: { lagerId: string; anzahl: number }) {
  const { laeuft, los } = useAktion();
  const nachfuehren = React.useEffectEvent(() => los(() => entwuerfeNachfuehren(lagerId)));
  React.useEffect(() => { if (anzahl) nachfuehren(); }, [anzahl]);
  return anzahl ? <Button variant="outline" className="mb-4 w-full bg-white sm:w-auto" disabled={laeuft} onClick={() => los(() => entwuerfeNachfuehren(lagerId))}><RotateCcw className={laeuft ? "animate-spin" : ""} /> {laeuft ? "Entwürfe werden nachgeführt" : "Entwürfe nachführen"}</Button> : null;
}

export function AlleSenden({ lagerId, rechnungen, gesperrt }: { lagerId: string; rechnungen: [id: string, stand: string][]; gesperrt: boolean }) {
  const { laeuft, los } = useAktion();
  const text = rechnungen.length === 1 ? "1 Rechnung" : `${rechnungen.length} Rechnungen`;
  return <Button className="w-full sm:w-auto" disabled={laeuft || gesperrt} onClick={() => los(() => alleSenden(lagerId, rechnungen), `${text} jetzt per E-Mail verschicken?`)}><Send /> {text} senden</Button>;
}

export function BezahltHaken({ id, bezahlt, name }: { id: string; bezahlt: boolean; name: string }) {
  const { laeuft, los } = useAktion();
  return (
    <label className="grid min-h-14 w-14 shrink-0 cursor-pointer place-items-center self-stretch border-r border-ink/[0.07] hover:bg-accent/5">
      <input type="checkbox" aria-label={`Bezahlt, ${name}`} title="Bezahlt" checked={bezahlt} disabled={laeuft} onChange={() => los(() => statusSetzen(id, bezahlt ? "gesendet" : "bezahlt", bezahlt ? "bezahlt" : "gesendet"))} className="size-6 accent-emerald-700" />
    </label>
  );
}

export function NeuBerechnen({ id, stand }: { id: string; stand: string }) {
  const { laeuft, los } = useAktion();
  return <button type="button" disabled={laeuft} onClick={() => los(() => neuBerechnen(id, stand), "Wieder aus Anmeldung und Preisen berechnen? Deine Änderungen an dieser Rechnung gehen verloren.")} className="inline-flex min-h-11 items-center font-bold text-accent hover:underline">Neu berechnen</button>;
}

/** Entscheid zu einem Entwurf: zuerst prüfen, danach folgt gleich der nächste. Erst Geprüftes lässt sich senden. */
export function EntwurfLeiste({ id, stand, gesehen, fuer, nummer, fehlt, geprueft, email, weiter }: { id: string; stand: string; gesehen: string; fuer: string; nummer: string; fehlt: string; geprueft: boolean; email: string; weiter: string }) {
  const { laeuft, los } = useAktion();
  const router = useRouter(), danach = () => router.push(weiter);
  return (
    <Entscheidleiste hinweis={fehlt ? <span className="font-semibold text-red-800">{fehlt}</span> : <>Geht an <span className="font-semibold text-ink">{email}</span></>}>
      <Button variant="dangerOutline" className={LEISTE_KNOPF} disabled={laeuft} onClick={() => los(() => statusSetzen(id, "storniert", "entwurf", stand), `Braucht diese Familie keine Rechnung?\n\nDer Entwurf kommt zu «Storniert»${nummer ? `, die Nummer ${nummer} bleibt vergeben` : ""}. Dort lässt sich jederzeit eine neue erstellen.`, danach)}><Ban /> Keine Rechnung</Button>
      {fehlt ? null : <Button asChild variant="outline" className={LEISTE_KNOPF}><a href={`/api/pdf/rechnungen/${id}`} target="_blank"><FileText /> PDF ansehen</a></Button>}
      {geprueft ? <Button className={LEISTE_HAUPTKNOPF} disabled={laeuft} onClick={() => los(() => senden(id, stand), `Rechnung an ${email} senden?`)}><Send /> Senden</Button>
        : <Button variant="success" className={LEISTE_HAUPTKNOPF} disabled={laeuft || !!fehlt} onClick={() => los(() => pruefen(id, stand, gesehen, fuer), undefined, danach)}><Check /> Geprüft</Button>}
    </Entscheidleiste>
  );
}

/** Nach dem Versand: bezahlt abhaken oder stornieren. Storniertes ersetzt nur, wer es ausdrücklich will. */
export function Schritte({ id, status, ersetzbar }: { id: string; status: "gesendet" | "bezahlt" | "storniert"; ersetzbar: boolean }) {
  const { laeuft, los } = useAktion();
  if (status === "storniert") return ersetzbar ? <Button disabled={laeuft} onClick={() => los(() => neueRechnung(id))}><FilePlus2 /> Neue Rechnung erstellen</Button> : null;
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant={status === "bezahlt" ? "outline" : "success"} disabled={laeuft} onClick={() => los(() => statusSetzen(id, status === "bezahlt" ? "gesendet" : "bezahlt", status))}>{status === "bezahlt" ? "Doch nicht bezahlt" : "Bezahlt"}</Button>
      {status === "gesendet" ? <Button variant="dangerOutline" disabled={laeuft} onClick={() => los(() => statusSetzen(id, "storniert", status), "Diese Rechnung stornieren? Die Familie bekommt keine Mail. Danach lässt sich hier eine neue erstellen.")}>Stornieren</Button> : null}
    </div>
  );
}
