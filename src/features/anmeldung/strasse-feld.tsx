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
  const suche = React.useRef<{ uhr?: ReturnType<typeof setTimeout>; ab?: AbortController }>({});
  const zu = () => { clearTimeout(suche.current.uhr); suche.current.ab?.abort(); setListe([]); setAktiv(-1); };
  React.useEffect(() => { const s = suche.current; return () => { clearTimeout(s.uhr); s.ab?.abort(); }; }, []);

  const suchen = (strasse: string, ort: string) => {
    zu();
    if (strasse.trim().length < 3) return;
    suche.current.uhr = setTimeout(async () => {
      const ab = (suche.current.ab = new AbortController());
      try {
        const antwort = await fetch("/api/adresse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: `${strasse.trim()} ${ort}`.trim() }), signal: ab.signal });
        const neu = antwort.ok ? ((await antwort.json()) as Vorschlag[]) : [];
        // Steht genau das schon da, gibt es nichts vorzuschlagen.
        const passend = neu.filter((v) => !(v.strasse === strasse && v.plz === kontakt.plz));
        if (ab.signal.aborted || document.activeElement !== feld.current) return;
        setListe(passend);
        // Auf dem Handy verdeckt die Tastatur die untere Hälfte: Feld nach oben, damit die Vorschläge sichtbar sind.
        if (passend.length && matchMedia("(pointer: coarse)").matches) feld.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      } catch { /* ohne Vorschläge weitertippen */ }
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
    <div>
      <Input {...props} id={id} ref={feld} value={kontakt.strasse} className={cn("scroll-mt-28", props.className)}
        role="combobox" aria-expanded={offen} aria-controls={`${id}-liste`} aria-autocomplete="list" aria-activedescendant={aktiv >= 0 ? `${id}-${aktiv}` : undefined}
        onChange={(e) => {
          const strasse = e.target.value;
          // Füllt das Handy die ganze Adresse selbst aus, braucht es keine Vorschläge.
          const getippt = /^(insertText|insertComposition|delete|insertFromPaste)/.test((e.nativeEvent as InputEvent).inputType ?? "");
          const gleicheStrasse = /\s$|\d/.test(strasse) && !!kontakt.plz && strasse.startsWith(kontakt.strasse.replace(/\s*\d.*$/, "").trim());
          setKontakt({ ...kontakt, strasse });
          if (getippt) suchen(strasse, gleicheStrasse ? `${kontakt.plz} ${kontakt.ort}` : ""); else zu();
        }}
        onKeyDown={(e) => {
          if (!offen) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAktiv((n) => (n + (e.key === "ArrowDown" ? 1 : liste.length + (n < 0 ? 1 : 0) - 1)) % liste.length); }
          else if (e.key === "Enter" && aktiv >= 0) { e.preventDefault(); waehlen(liste[aktiv]); }
          else if (e.key === "Escape") zu();
        }}
        onBlur={zu} />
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
      <p role="status" className="sr-only">{offen ? `${liste.length} ${liste.length === 1 ? "Vorschlag" : "Vorschläge"}` : ""}</p>
    </div>
  );
}
