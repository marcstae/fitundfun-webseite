"use client";

import * as React from "react";
import { FileText, Link2, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cockpit, speichern } from "@/lib/cockpit";
import { documentHref } from "./links";
import { Button, ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dropzone } from "@/components/edit/dropzone";
import { SaveDialog, SortierPfeile, useReihenfolge, useSaveAction } from "@/components/edit/save-dialog";
import type { DokumentRecord } from "@/lib/pb-types";

export function EditableDokumentList({
  lagerId,
  existing,
}: {
  lagerId: string;
  existing: DokumentRecord[];
}) {
  const [items, setItems] = React.useState(existing);
  const [dialog, setDialog] = React.useState<DokumentRecord | "neu" | null>(null);

  const reihenfolge = useReihenfolge(items, setItems, "dokumente");

  const copyLink = async (document: DokumentRecord) => {
    const url = new URL(documentHref(document), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link kopiert – er bleibt auch nach einer neuen Fassung gültig.");
    } catch {
      // Ohne HTTPS gibt es keine Zwischenablage-API: Link zum manuellen Kopieren anzeigen.
      window.prompt("Link zum Kopieren:", url);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {items.length === 0 ? "Noch keine Dokumente." : `${items.length} Dokument${items.length === 1 ? "" : "e"}`}
        </p>
        <Button onClick={() => setDialog("neu")}>
          <Plus /> Dokument hochladen
        </Button>
      </div>
      {items.length > 0 && (
        <ul className="mt-4 space-y-2">
          {items.map((d, index) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl bg-ink/[0.03] px-3 py-2 text-sm"
            >
              <span className="flex min-w-0 flex-1 basis-48 items-center gap-2">
                {d.sensibel ? (
                  <Lock className="size-4 shrink-0 text-muted" aria-hidden />
                ) : (
                  <FileText className="size-4 shrink-0 text-accent" aria-hidden />
                )}
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{d.name}</span>
                  <span className="block text-xs text-muted">
                    {d.sensibel ? "Geschützt (Lagerpasswort)" : "Öffentlich"}
                  </span>
                </span>
              </span>
              <span className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => copyLink(d)}
                  className={ICON_BUTTON}
                  aria-label={`Link zu ${d.name} kopieren`}
                  title="Link kopieren"
                >
                  <Link2 className="size-4" />
                </button>
                <SortierPfeile name={d.name} index={index} anzahl={items.length} {...reihenfolge} />
                <button
                  type="button"
                  onClick={() => setDialog(d)}
                  className={ICON_BUTTON}
                  aria-label={`${d.name} bearbeiten oder neue Fassung hochladen`}
                >
                  <Pencil className="size-4" />
                </button>
                <DeleteDoc doc={d} onDeleted={() => setItems((current) => current.filter((item) => item.id !== d.id))} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {dialog && (
        <DokumentForm
          lagerId={lagerId}
          doc={dialog === "neu" ? null : dialog}
          nextSort={Math.max(0, ...items.map((item) => item.sort || 0)) + 1}
          onSaved={(saved) => {
            setItems((current) => [
              ...current.filter((item) => dialog === "neu" || item.id !== dialog.id),
              saved,
            ].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)));
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function DokumentForm({
  lagerId,
  doc,
  nextSort,
  onSaved,
  onClose,
}: {
  lagerId: string;
  doc: DokumentRecord | null;
  nextSort: number;
  onSaved: (document: DokumentRecord) => void;
  onClose: () => void;
}) {
  const [name, setName] = React.useState(doc?.name || "");
  // Neue Dokumente sind geschützt, bis bewusst «Für alle sichtbar» gewählt wird:
  // Teilnehmerlisten und Zimmerpläne enthalten Personendaten von Kindern.
  const [sensibel, setSensibel] = React.useState(doc?.sensibel ?? true);
  const [file, setFile] = React.useState<File | null>(null);
  const { saving, run } = useSaveAction();

  const save = async () => {
    if (!name.trim()) {
      toast.error("Bitte einen Namen eingeben.");
      return;
    }
    if (!doc && !file) {
      toast.error("Bitte eine PDF- oder Word-Datei wählen.");
      return;
    }
    let saved: DokumentRecord | null = null;
    const ok = await run(async () => {
      const form = new FormData();
      // Beim Bearbeiten nur Geändertes und den geladenen Stand: PocketBase lehnt Veraltetes ab (cockpit.js).
      if (doc) form.set("vorher", JSON.stringify(doc));
      else {
        form.set("lager", lagerId);
        form.set("sort", String(nextSort));
      }
      if (name.trim() !== doc?.name) form.set("name", name.trim());
      if (sensibel !== doc?.sensibel) form.set("sensibel", String(sensibel));
      if (file) form.set("datei", file);

      saved = await speichern<DokumentRecord>("dokumente", doc?.id, form);
    });
    if (ok && saved) onSaved(saved);
  };

  return (
    <SaveDialog
      open
      onOpenChange={(o) => { if (!o) onClose(); }}
      title={doc ? "Dokument bearbeiten" : "Dokument hochladen"}
      description={
        doc
          ? "Neue Fassung hochladen oder Angaben ändern. Bereits verschickte Links bleiben gültig, auch wenn sich die Sichtbarkeit ändert."
          : "PDF oder Word (.docx), höchstens 25 MB."
      }
      saving={saving}
      onSave={save}
    >
      <div className="space-y-2">
        <Label htmlFor="doc-name">Name</Label>
        <Input
          id="doc-name"
          value={name}
          placeholder="z. B. Anmeldeformular 2027"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label>{doc ? "Neue Fassung (optional)" : "Datei"}</Label>
        <Dropzone
          accept="application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,.docx"
          formats="PDF oder Word (.docx)"
          maxSizeMB={25}
          onFile={setFile}
          currentName={file ? file.name : doc?.datei}
          hint="PDF oder Word (.docx) hierher ziehen oder"
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">Wer darf es sehen?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <VisibilityOption
            checked={sensibel}
            onChange={() => setSensibel(true)}
            title="Nur mit Lagerpasswort"
            text="Für Teilnehmerliste, Zimmerplan und alles mit Namen."
          />
          <VisibilityOption
            checked={!sensibel}
            onChange={() => setSensibel(false)}
            title="Für alle sichtbar"
            text="Für Anmeldeformular, Programm und allgemeine Infos."
          />
        </div>
      </fieldset>
    </SaveDialog>
  );
}

function VisibilityOption({
  checked,
  onChange,
  title,
  text,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  text: string;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${
        checked ? "border-accent bg-accent/5" : "border-ink/15 hover:border-ink/30"
      }`}
    >
      <input
        type="radio"
        name="sichtbarkeit"
        checked={checked}
        onChange={onChange}
        className="mt-1 size-4 accent-[var(--color-accent)]"
      />
      <span>
        <span className="block text-sm font-bold text-ink">{title}</span>
        <span className="block text-xs text-muted">{text}</span>
      </span>
    </label>
  );
}

function DeleteDoc({ doc, onDeleted }: { doc: DokumentRecord; onDeleted: () => void }) {
  const { saving: busy, run } = useSaveAction();
  const del = async () => {
    if (!window.confirm(`Dokument «${doc.name}» wirklich löschen? Verschickte Links funktionieren danach nicht mehr.`)) return;
    if (await run(() => cockpit(`dokumente/${doc.id}`, "DELETE"), "Löschen fehlgeschlagen", "Gelöscht")) onDeleted();
  };
  return (
    <button
      type="button"
      onClick={del}
      disabled={busy}
      className="inline-flex size-10 items-center justify-center rounded-md text-red-600/80 hover:bg-red-50 hover:text-red-600 sm:size-8"
      aria-label={`${doc.name} löschen`}
    >
      <Trash2 className="size-4" />
    </button>
  );
}
