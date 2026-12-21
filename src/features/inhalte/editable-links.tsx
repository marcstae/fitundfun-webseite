"use client";

import * as React from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cockpit, geaendert, speichern } from "@/lib/cockpit";
import { Button, ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SaveDialog, SortierPfeile, useReihenfolge, useSaveAction } from "@/components/edit/save-dialog";
import { isValidHttpUrl } from "@/lib/url";
import type { LinkRecord } from "@/lib/pb-types";

export function EditableLinks({ existing }: { existing: LinkRecord[] }) {
  const [items, setItems] = React.useState(existing);
  const [dialog, setDialog] = React.useState<LinkRecord | "neu" | null>(null);

  const reihenfolge = useReihenfolge(items, setItems, "links");
  const { run } = useSaveAction();

  const del = async (it: LinkRecord) => {
    if (!window.confirm(`Link «${it.titel}» löschen?`)) return;
    if (await run(() => cockpit(`links/${it.id}`, "DELETE"), "Löschen fehlgeschlagen", "Gelöscht"))
      setItems((alt) => alt.filter((x) => x.id !== it.id));
  };

  return (
    <div className="rounded-2xl border border-dashed border-accent/30 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-muted">
          Nützliche Links
        </span>
        <Button size="sm" onClick={() => setDialog("neu")}>
          <Plus /> Hinzufügen
        </Button>
      </div>
      {items.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {items.map((it, index) => (
            <li
              key={it.id}
              className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-ink/[0.03] px-3 py-2 text-sm"
            >
              <span className="min-w-0 flex-1 basis-40 truncate font-semibold">{it.titel}</span>
              <span className="flex shrink-0 gap-1">
                <SortierPfeile name={it.titel} index={index} anzahl={items.length} {...reihenfolge} />
                <button
                  onClick={() => setDialog(it)}
                  className={ICON_BUTTON}
                  aria-label={`${it.titel} bearbeiten`}
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  onClick={() => del(it)}
                  className="inline-flex size-10 items-center justify-center rounded-md sm:size-8 text-red-600/70 hover:bg-red-50 hover:text-red-600"
                  aria-label={`${it.titel} löschen`}
                >
                  <Trash2 className="size-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {dialog && (
        <LinkForm
          item={dialog === "neu" ? null : dialog}
          nextSort={Math.max(0, ...items.map((item) => item.sort || 0)) + 1}
          onSaved={(link) => {
            setItems((alt) => [...alt.filter((x) => x.id !== link.id), link].sort((a, b) => a.sort - b.sort || a.titel.localeCompare(b.titel)));
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function LinkForm({
  item,
  nextSort,
  onSaved,
  onClose,
}: {
  item: LinkRecord | null;
  nextSort: number;
  onSaved: (link: LinkRecord) => void;
  onClose: () => void;
}) {
  const [titel, setTitel] = React.useState(item?.titel || "");
  const [url, setUrl] = React.useState(item?.url || "");
  const { saving, run } = useSaveAction();

  const save = async () => {
    if (!titel.trim() || !isValidHttpUrl(url)) {
      toast.error("Bitte Titel und gültige URL eingeben.");
      return;
    }
    await run(async () => {
      const data = { titel: titel.trim(), url: url.trim() };
      const link = await speichern<LinkRecord>("links", item?.id,
        item ? { ...geaendert(item, data), vorher: JSON.stringify(item) } : { ...data, sort: nextSort });
      onSaved(link);
    });
  };

  return (
    <SaveDialog
      open
      onOpenChange={(o) => { if (!o) onClose(); }}
      title={item ? "Link bearbeiten" : "Link hinzufügen"}
      saving={saving}
      onSave={save}
    >
      <div className="space-y-2">
        <Label htmlFor="lnk-titel">Titel</Label>
        <Input
          id="lnk-titel"
          value={titel}
          placeholder="z. B. Bergbahnen Brigels"
          onChange={(e) => setTitel(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lnk-url">URL</Label>
        <Input
          id="lnk-url"
          value={url}
          placeholder="https://…"
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>
    </SaveDialog>
  );
}
