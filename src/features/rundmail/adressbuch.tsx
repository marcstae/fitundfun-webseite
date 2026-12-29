"use client";

import * as React from "react";
import { Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { SaveDialog, useSaveAction } from "@/components/edit/save-dialog";
import { Button, ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cockpit, speichern } from "@/lib/cockpit";
import { cn } from "@/lib/utils";
import { adressenEinfuegen } from "./actions";
import { adressenAus, type Adresse, type Empfaenger } from "./empfaenger";

const FELD = "block w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

export function Adressbuch({ adressen, neue }: { adressen: Adresse[]; neue: Empfaenger[] }) {
  const [suche, setSuche] = React.useState("");
  const [einfuegen, setEinfuegen] = React.useState(false);
  const [text, setText] = React.useState("");
  const [offen, setOffen] = React.useState<Adresse | null>(null);
  const [laeuft, start] = React.useTransition();
  const { saving, run } = useSaveAction();

  const erkannt = React.useMemo(() => adressenAus(text), [text]);
  const bekannt = new Set(adressen.map((a) => a.email.toLowerCase()));
  const dazu = erkannt.filter((a) => !bekannt.has(a.email));
  const uebernehmen = (liste: Empfaenger[], danach?: () => void) => start(async () => {
    try {
      const e = await adressenEinfuegen(liste);
      if (e.ok) toast.success(e.meldung); else toast.error(e.meldung, { duration: 12000 });
      // Sonst wäre weg, was noch zu berichtigen ist. Bereits Hinzugefügtes zählt als «schon da».
      if (e.ok) danach?.();
    } catch {
      toast.error("Keine Verbindung. Bitte nochmals versuchen, Doppelte werden erkannt.");
    }
  });
  const gefiltert = adressen.filter((a) => `${a.name} ${a.email} ${a.notiz}`.toLowerCase().includes(suche.trim().toLowerCase()));

  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setEinfuegen(true)}><Plus /> Adressen</Button>
        {neue.length ? <Button variant="outline" className="bg-white" disabled={laeuft} onClick={() => { if (window.confirm(`Aus den Anmeldungen übernehmen?\n\n${neue.map((n) => `${n.name}, ${n.email}`).join("\n")}`)) uebernehmen(neue); }}><UserPlus /> {neue.length} aus Anmeldungen</Button> : null}
      </div>
      {adressen.length ? (
        <>
          <Input type="search" aria-label="Adressen durchsuchen" placeholder="Suchen" value={suche} onChange={(e) => setSuche(e.target.value)} className="mt-5 max-w-sm" />
          <ul className="mt-4 divide-y divide-ink/[0.07] overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
            {gefiltert.map((a) => (
              <li key={a.id} className="flex items-center gap-2 py-2 pl-5 pr-3">
                <span className={cn("min-w-0 flex-1", !a.aktiv && "text-muted")}>
                  <span className={cn("block wrap-anywhere font-bold", a.aktiv && "text-ink")}>{a.name || a.email}{a.aktiv ? null : <span className="ml-2 rounded-full bg-ink/5 px-2 py-0.5 text-xs">inaktiv</span>}</span>
                  <span className="block wrap-anywhere text-sm text-muted">{[a.name && a.email, a.notiz].filter(Boolean).join(", ")}</span>
                </span>
                <button type="button" className={ICON_BUTTON} aria-label={`${a.name || a.email} bearbeiten`} onClick={() => setOffen(a)}><Pencil className="size-4" /></button>
                <button type="button" className={ICON_BUTTON} aria-label={`${a.name || a.email} löschen`} disabled={saving}
                  onClick={() => { if (window.confirm(`${a.name || a.email} löschen?`)) void run(() => cockpit(`adressen/${a.id}`, "DELETE"), "Löschen fehlgeschlagen", "Gelöscht"); }}><Trash2 className="size-4" /></button>
              </li>
            ))}
            {gefiltert.length ? null : <li className="p-6 text-center text-muted">Keine Adresse gefunden.</li>}
          </ul>
        </>
      ) : <p className="mt-6 rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-8 text-center text-muted">Noch keine Adressen.</p>}

      <SaveDialog open={einfuegen} onOpenChange={setEinfuegen} title="Adressen hinzufügen" saving={laeuft}
        saveLabel={dazu.length ? `${dazu.length} hinzufügen` : "Hinzufügen"}
        onSave={() => { if (!dazu.length) return void toast.error(erkannt.length ? "Diese Adressen sind alle schon da." : "Darin steckt keine E-Mail-Adresse."); uebernehmen(dazu, () => { setEinfuegen(false); setText(""); }); }}>
        <div className="space-y-2">
          <Label htmlFor="einfuegen">Eine oder viele, aus Outlook, Excel oder von Hand</Label>
          <textarea id="einfuegen" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Petra Muster <petra@example.ch>\nreto@example.ch"} className={FELD} />
        </div>
        {erkannt.length ? (
          <div role="status" className="text-sm">
            <p className="font-semibold text-ink">{dazu.length} neu{erkannt.length > dazu.length ? `, ${erkannt.length - dazu.length} schon da` : ""}</p>
            <ul className="mt-1 max-h-40 overflow-y-auto text-muted">{dazu.map((a) => <li key={a.email} className="wrap-anywhere">{a.name ? `${a.name}, ` : ""}{a.email}</li>)}</ul>
          </div>
        ) : null}
      </SaveDialog>
      {offen ? <Bearbeiten key={offen.id} adresse={offen} saving={saving} schliessen={() => setOffen(null)}
        save={async (neu) => { if (await run(() => speichern("adressen", offen.id, { ...neu, vorher: JSON.stringify(offen) }))) setOffen(null); }} /> : null}
    </div>
  );
}

function Bearbeiten({ adresse, saving, schliessen, save }: { adresse: Adresse; saving: boolean; schliessen: () => void; save: (neu: Partial<Adresse>) => Promise<void> }) {
  const [f, setF] = React.useState({ name: adresse.name, email: adresse.email, aktiv: adresse.aktiv, notiz: adresse.notiz });
  return (
    <SaveDialog open onOpenChange={schliessen} title="Adresse bearbeiten" saving={saving} onSave={() => void save({ ...f, name: f.name.trim(), email: f.email.trim().toLowerCase(), notiz: f.notiz.trim() })}>
      {([["name", "Name", "text"], ["email", "E-Mail", "email"], ["notiz", "Notiz", "text"]] as const).map(([id, label, type]) => (
        <div key={id} className="space-y-2"><Label htmlFor={`adresse-${id}`}>{label}</Label><Input id={`adresse-${id}`} type={type} autoComplete="off" value={f[id]} onChange={(e) => setF({ ...f, [id]: e.target.value })} /></div>
      ))}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold text-ink"><input type="checkbox" checked={f.aktiv} onChange={(e) => setF({ ...f, aktiv: e.target.checked })} className="size-6 accent-[var(--color-accent)]" /> Bekommt Einladungen</label>
    </SaveDialog>
  );
}
