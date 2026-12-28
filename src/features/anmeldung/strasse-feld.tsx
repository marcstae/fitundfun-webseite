"use client";

import * as React from "react";
import { MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Vorschlag } from "./adressen";
import type { Kontakt } from "./personen";

/** Strasse mit Vorschlägen aus dem amtlichen Verzeichnis. Wer nichts auswählt, tippt einfach weiter. */
export function StrasseFeld({ id, kontakt, setKontakt, ...props }: { id: string; kontakt: Kontakt; setKontakt: (kontakt: Kontakt) => void } & Omit<React.ComponentProps<typeof Input>, "onChange" | "value">) {
  const [liste, setListe] = React.useState<Vorschlag[]>([]);
  const [aktiv, setAktiv] = React.useState(-1);
  const feld = React.useRef<HTMLInputElement>(null);
  const suche = React.useRef<{ uhr?: ReturnType<typeof setTimeout>; ab?: AbortController; nr: number; gezeigt: number }>({ nr: 0, gezeigt: 0 });
  const zeige = (neu: Vorschlag[]) => { setListe(neu); setAktiv(-1); };
  const zu = () => { clearTimeout(suche.current.uhr); suche.current.ab?.abort(); suche.current.ab = undefined; zeige([]); };
  React.useEffect(() => { const s = suche.current; return () => { clearTimeout(s.uhr); s.ab?.abort(); }; }, []);

  // Beim automatischen Ausfüllen kommen PLZ und Ort erst nach der Strasse. Die Suche braucht den neuesten Stand.
  const neuester = React.useRef(kontakt);
  React.useEffect(() => { neuester.current = kontakt; }, [kontakt]);

  const suchen = (strasse: string, mitOrt: boolean) => {
    // Laufende Abfragen und die bisherige Liste bleiben: Eine Antwort dauert länger als der nächste Buchstabe,
    // sonst sähe man beim Tippen nie Vorschläge.
    clearTimeout(suche.current.uhr);
    if (strasse.trim().length < 3) return zu();
    const plzVorher = kontakt.plz;
    suche.current.uhr = setTimeout(async () => {
      if (document.activeElement !== feld.current) return;
      const { plz, ort } = neuester.current, ab = (suche.current.ab ??= new AbortController()), nr = ++suche.current.nr;
      const q = mitOrt || plz !== plzVorher ? `${strasse.trim()} ${plz} ${ort}`.trim() : strasse.trim();
      try {
        const antwort = await fetch("/api/adresse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q }), signal: ab.signal });
        const neu = antwort.ok ? ((await antwort.json()) as Vorschlag[]) : [];
        if (ab.signal.aborted || nr < suche.current.gezeigt || document.activeElement !== feld.current) return;
        suche.current.gezeigt = nr;
        // Steht genau diese Adresse schon da, ist sie richtig, und es gibt nichts vorzuschlagen.
        if (neu.some((v) => v.strasse === strasse.trim() && v.plz === plz)) return zeige([]);
        zeige(neu);
        // Auf dem Handy verdeckt die Tastatur die untere Hälfte: Feld nach oben, damit die Vorschläge sichtbar sind.
        if (neu.length && matchMedia("(pointer: coarse)").matches) feld.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      } catch { if (!ab.signal.aborted && nr === suche.current.nr) zeige([]); /* ohne Vorschläge weitertippen */ }
    }, 200);
  };
  const waehlen = (v: Vorschlag) => {
    zu();
    setKontakt({ ...kontakt, ...v });
    feld.current?.focus();
  };

  const offen = liste.length > 0;
  React.useEffect(() => { if (aktiv >= 0) document.getElementById(`${id}-${aktiv}`)?.scrollIntoView({ block: "nearest" }); }, [aktiv, id]);
  return (
    // Offen über der Fussleiste mit «Weiter»: Über der Tastatur bleibt auf dem Handy sonst Platz für nur drei Vorschläge.
    <div className={cn("relative", offen && "z-30")}>
      <Input {...props} id={id} ref={feld} value={kontakt.strasse} className={cn("scroll-mt-28", props.className)}
        role="combobox" aria-expanded={offen} aria-controls={`${id}-liste`} aria-autocomplete="list" aria-activedescendant={aktiv >= 0 ? `${id}-${aktiv}` : undefined}
        onChange={(e) => {
          const strasse = e.target.value;
          const gleicheStrasse = /\s$|\d/.test(strasse) && !!kontakt.plz && strasse.startsWith(kontakt.strasse.replace(/\s*\d.*$/, "").trim());
          setKontakt({ ...kontakt, strasse });
          // Bei jeder Änderung, nicht nur bei Tastendrücken: Wortvorschläge der Tastatur, Diktat und automatisches
          // Ausfüllen melden sich in Safari anders.
          suchen(strasse, gleicheStrasse);
        }}
        onKeyDown={(e) => {
          if (!offen) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAktiv((n) => (n + (e.key === "ArrowDown" ? 1 : liste.length + (n < 0 ? 1 : 0) - 1)) % liste.length); }
          else if (e.key === "Enter" && aktiv >= 0) { e.preventDefault(); waehlen(liste[aktiv]); }
          else if (e.key === "Escape") zu();
        }}
        // Verzögert: Das iPhone nimmt den Fokus manchmal weg, bevor der Tipp auf den Vorschlag ankommt.
        onBlur={() => { clearTimeout(suche.current.uhr); suche.current.uhr = setTimeout(zu, 300); }} />
      <ul id={`${id}-liste`} role="listbox" aria-label="Adressvorschläge" hidden={!offen} className="mt-1.5 max-h-[16.5rem] overflow-y-auto overscroll-contain rounded-xl border border-ink/15 bg-white shadow-lg">
        {liste.map((v, i) => (
          // preventDefault: Das Feld behält den Fokus, sonst schlösse sich die Liste vor dem Tippen.
          <li key={v.strasse + v.plz + v.ort} id={`${id}-${i}`} role="option" aria-selected={i === aktiv} onPointerDown={(e) => e.preventDefault()} onClick={() => waehlen(v)}
            className={cn("flex min-h-12 cursor-pointer items-center gap-3 border-t border-ink/[0.07] px-4 py-2 leading-snug first:border-t-0", i === aktiv ? "bg-accent/10" : "hover:bg-accent/5")}>
            <MapPin className="size-4 shrink-0 text-accent" aria-hidden />
            <span className="min-w-0 wrap-anywhere"><span className="font-semibold text-ink">{v.strasse}</span><span className="block text-sm text-muted">{v.plz} {v.ort}</span></span>
          </li>
        ))}
      </ul>
      {/* swisstopo verlangt die Quellenangabe (E-46). In der Ecke wie auf einer Landkarte: braucht keinen Platz. */}
      <span hidden={!offen} className="pointer-events-none absolute right-1.5 bottom-1 rounded bg-white/85 px-1 text-[0.625rem] leading-tight text-muted">© swisstopo</span>
      <p role="status" className="sr-only">{offen ? `${liste.length} ${liste.length === 1 ? "Vorschlag" : "Vorschläge"}` : ""}</p>
    </div>
  );
}
