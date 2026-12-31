"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { danachWechseln, verlassenErlaubt } from "./leave-guard";
import { fehlertext, useFormular } from "./save-dialog";

const STAND = {
  erledigt: ["bg-emerald-100 text-emerald-800", "Erledigt"],
  offen: ["border-2 border-amber-500 bg-amber-50", "Offen"],
  unnoetig: ["border-2 border-dashed border-ink/20", "Nicht nötig"],
} as const;

/**
 * Zeile einer Einrichtungsliste. Der Knopf klappt das Formular darunter auf. Offen ist immer nur eines
 * (die Liste merkt sich, welches), damit klar ist, was «Speichern» sichert.
 */
export function Abschnitt({ id, titel, text, art, offen, oeffnen, knopf, children }: {
  id: string; titel: string; text: string; art: keyof typeof STAND; offen: boolean; oeffnen: () => void;
  /** Beschriftung oder ein eigener Knopf, etwa ein Link. */
  knopf: React.ReactNode; children?: React.ReactNode;
}) {
  const formular = React.useRef<HTMLDivElement>(null), oeffner = React.useRef<HTMLButtonElement>(null), warOffen = React.useRef(offen);
  React.useEffect(() => {
    if (warOffen.current === offen) return;
    warOffen.current = offen;
    if (offen) {
      // Der Fokus folgt dem Formular. Kein Feld direkt, sonst springt am Handy die Tastatur auf.
      formular.current?.focus({ preventScroll: true });
      // Klappt dabei darüber ein langer Abschnitt zu, begänne dieser sonst weit über dem Bildschirm.
      const abschnitt = formular.current?.closest("section");
      if (abschnitt && abschnitt.getBoundingClientRect().top < 0) abschnitt.scrollIntoView();
      return;
    }
    // Zurück zum Knopf, ausser ein anderer Abschnitt ging auf und hat den Fokus schon.
    const uhr = setTimeout(() => { if (document.activeElement === document.body) oeffner.current?.focus(); });
    return () => clearTimeout(uhr);
  }, [offen]);
  return (
    <section id={id} aria-labelledby={`${id}-titel`} className="scroll-mt-4 border-t border-ink/[0.07] px-5 py-4 first:border-t-0 sm:px-7">
      <div className="flex items-start gap-3.5">
        <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", STAND[art][0])}>
          {art === "erledigt" ? <Check className="size-4" strokeWidth={3} aria-hidden /> : null}<span className="sr-only">{STAND[art][1]}</span>
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-titel`} className="font-bold text-ink">{titel}</h2>
          <p className="mt-0.5 wrap-anywhere text-sm leading-relaxed text-muted">{text}</p>
        </div>
        {typeof knopf !== "string" ? knopf : offen ? null : (
          <button ref={oeffner} type="button" aria-expanded={false} aria-label={`${titel}: ${knopf}`} onClick={() => { if (verlassenErlaubt()) oeffnen(); }} className={ABSCHNITT_KNOPF}>{knopf}</button>
        )}
      </div>
      {offen && children ? <div ref={formular} tabIndex={-1} role="group" aria-labelledby={`${id}-titel`} className="mt-4 outline-none sm:pl-[2.375rem]">{children}</div> : null}
    </section>
  );
}

export const ABSCHNITT_KNOPF = "-my-2 -mr-2 inline-flex min-h-11 shrink-0 items-center rounded-xl px-2 text-sm font-bold text-accent hover:bg-accent/5";

/** Formular eines Abschnitts: eigener Stand, eigenes Speichern. Nach dem Speichern klappt er zu und die Liste zeigt den neuen Stand. */
export function useAbschnitt<T>(start: T, schliessen: () => void) {
  const router = useRouter();
  const { wert, setWert, alsGespeichert } = useFormular(start);
  const [speichert, setSpeichert] = React.useState(false);
  const [laedt, laden] = React.useTransition();
  // Bleibt neben den Knöpfen stehen, bis es stimmt. Eine Meldung am Rand ist weg, bevor man ein langes Formular durchgesehen hat.
  const [fehler, setFehler] = React.useState("");
  const setze = (neu: Partial<T>) => setWert((alt) => ({ ...alt, ...neu }));
  /** `ungueltig`: was die eigene Prüfung bemängelt, sonst leer. */
  const sichern = async (ungueltig: string | null | false | undefined, aktion: () => Promise<unknown>, sonst = "Speichern fehlgeschlagen. Deine Eingaben sind noch da, bitte nochmals versuchen.") => {
    setFehler(ungueltig || "");
    if (ungueltig) return;
    setSpeichert(true);
    try {
      await aktion();
    } catch (e) {
      console.error(e);
      const text = fehlertext(e) ?? sonst;
      setFehler(text);
      // Auch am Rand: Vielleicht ist schon der nächste Abschnitt offen.
      toast.error(text);
      return;
    } finally {
      setSpeichert(false);
    }
    toast.success("Gespeichert ✓");
    alsGespeichert(wert);
    // Zuklappen und neuer Stand erscheinen zusammen, sonst zeigte ein sofortiges «Ändern» nochmals die alten Werte.
    // Zuerst nimmt der Schutz seinen Eintrag aus dem Verlauf, sonst ginge das Laden dabei verloren.
    danachWechseln(() => laden(() => { router.refresh(); schliessen(); }));
  };
  const saving = speichert || laedt;
  const fuss = (onSave: () => void) => (
    <div className="mt-5">
      <div role="alert">{fehler ? <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">{fehler}</p> : null}</div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onSave} disabled={saving}>{saving ? "Speichert…" : "Speichern"}</Button>
        <Button variant="outline" className="bg-white" onClick={() => { if (verlassenErlaubt()) schliessen(); }} disabled={saving}>Abbrechen</Button>
      </div>
    </div>
  );
  /** `inert={saving}` am Formular: Was man während des Speicherns tippt, ginge beim Zuklappen verloren. */
  return { wert, setze, sichern, saving, fuss };
}
