"use client";

import * as React from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { anzahlKontakte } from "./actions";
import { cockpit, speichern } from "@/lib/cockpit";
import { Button, ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SaveDialog, SortierPfeile, useReihenfolge, useSaveAction } from "@/components/edit/save-dialog";
import type { KontaktgruppeRecord, KontaktRecord } from "@/lib/pb-types";

/** Gruppen der Kontaktseite: anlegen, umbenennen, sortieren, löschen (nur leere Gruppen). */
export function GruppenManager({ items, setItems, kontakte }: {
  items: KontaktgruppeRecord[];
  setItems: React.Dispatch<React.SetStateAction<KontaktgruppeRecord[]>>;
  kontakte: KontaktRecord[];
}) {
  const [dialog, setDialog] = React.useState<KontaktgruppeRecord | "neu" | null>(null);
  const anzahl = new Map<string, number>();
  for (const { gruppe } of kontakte) anzahl.set(gruppe, (anzahl.get(gruppe) ?? 0) + 1);

  const reihenfolge = useReihenfolge(items, setItems, "kontaktgruppen");
  const { run } = useSaveAction();
  const del = async (it: KontaktgruppeRecord) => {
    try {
      // Frisch nachzählen: Kontakte könnten inzwischen verschoben worden sein.
      const totalItems = await anzahlKontakte(it.id);
      if (totalItems > 0) {
        toast.error(`«${it.name}» enthält noch ${totalItems === 1 ? "einen Kontakt" : `${totalItems} Kontakte`}. Zuerst in eine andere Gruppe verschieben oder löschen.`);
        return;
      }
      if (!window.confirm(`Gruppe «${it.name}» löschen?`)) return;
      if (await run(() => cockpit(`kontaktgruppen/${it.id}`, "DELETE"), "Löschen fehlgeschlagen", "Gelöscht"))
        setItems((s) => s.filter((x) => x.id !== it.id));
    } catch (e) {
      toast.error("Löschen fehlgeschlagen");
      console.error(e);
    }
  };

  return (
    <div className="rounded-2xl border border-dashed border-accent/30 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-muted">Gruppen verwalten</span>
        <Button size="sm" onClick={() => setDialog("neu")}>
          <Plus /> Hinzufügen
        </Button>
      </div>
      {items.length === 0 ? <p className="mt-3 text-sm text-muted">Noch keine Gruppen.</p> : null}
      <ul className="mt-3 space-y-1.5">
        {items.map((it, index) => (
          <li key={it.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-ink/[0.03] px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 basis-40">
              <span className="block truncate font-semibold">{it.name}</span>
              <span className="block text-xs text-muted">
                {!anzahl.has(it.id) ? "Keine Kontakte – erscheint nicht auf der Seite" : anzahl.get(it.id) === 1 ? "1 Kontakt" : `${anzahl.get(it.id)} Kontakte`}
              </span>
            </span>
            <span className="flex shrink-0 gap-1">
              <SortierPfeile name={`Gruppe ${it.name}`} index={index} anzahl={items.length} {...reihenfolge} />
              <button onClick={() => setDialog(it)} className={ICON_BUTTON} aria-label={`Gruppe ${it.name} umbenennen`}>
                <Pencil className="size-4" />
              </button>
              <button onClick={() => del(it)} className="inline-flex size-10 items-center justify-center rounded-md sm:size-8 text-red-600/70 hover:bg-red-50 hover:text-red-600" aria-label={`Gruppe ${it.name} löschen`}>
                <Trash2 className="size-4" />
              </button>
            </span>
          </li>
        ))}
      </ul>
      {dialog && (
        <GruppeForm
          item={dialog === "neu" ? null : dialog}
          nextSort={Math.max(0, ...items.map((item) => item.sort || 0)) + 1}
          onSaved={(gruppe) => {
            setItems((alt) => [...alt.filter((x) => x.id !== gruppe.id), gruppe].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)));
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function GruppeForm({
  item,
  nextSort,
  onSaved,
  onClose,
}: {
  item: KontaktgruppeRecord | null;
  nextSort: number;
  onSaved: (gruppe: KontaktgruppeRecord) => void;
  onClose: () => void;
}) {
  const [name, setName] = React.useState(item?.name || "");
  const { saving, run } = useSaveAction();

  const save = async () => {
    if (!name.trim()) {
      toast.error("Bitte einen Namen für die Gruppe eingeben.");
      return;
    }
    await run(async () => {
      onSaved(await speichern<KontaktgruppeRecord>("kontaktgruppen", item?.id, { name: name.trim(), ...(item ? { vorher: JSON.stringify(item) } : { sort: nextSort }) }));
    });
  };

  return (
    <SaveDialog
      open
      onOpenChange={(o) => { if (!o) onClose(); }}
      title={item ? "Gruppe umbenennen" : "Gruppe hinzufügen"}
      description="Der Name erscheint als Überschrift über den Kontakten dieser Gruppe."
      saving={saving}
      onSave={save}
    >
      <div className="space-y-2">
        <Label htmlFor="g-name">Name der Gruppe</Label>
        <Input id="g-name" value={name} maxLength={60} placeholder="z. B. Snowboardlehrer" onChange={(e) => setName(e.target.value)} />
      </div>
    </SaveDialog>
  );
}
