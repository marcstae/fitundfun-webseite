"use client";

import * as React from "react";
import { Lock, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cockpit, geaendert, speichern } from "@/lib/cockpit";
import { Button, ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SaveDialog, SortierPfeile, useReihenfolge, useSaveAction } from "@/components/edit/save-dialog";
import { telefonAnzeige } from "@/lib/telefon";
import type { KontaktgruppeRecord, KontaktRecord } from "@/lib/pb-types";
import { GruppenManager } from "./gruppen-manager";
import { telefonGueltig } from "./inhaltsseiten";
import { Block } from "./inhaltsseiten-editor";

/** Kontakte und Gruppen teilen sich den Stand: Gruppennamen in der einen, Anzahl Kontakte in der anderen Liste. */
export function KontaktVerwaltung(initial: { kontakte: KontaktRecord[]; gruppen: KontaktgruppeRecord[] }) {
  const [kontakte, setKontakte] = React.useState(initial.kontakte);
  const [gruppen, setGruppen] = React.useState(initial.gruppen);
  return (
    <>
      <Block titel="Kontaktpersonen" text="Name, E-Mail und Telefon, je öffentlich oder nur mit Lagerpasswort. Pfeile ändern die Reihenfolge innerhalb der Gruppe. Für einen Gruppenwechsel den Kontakt bearbeiten.">
        <KontakteManager items={kontakte} setItems={setKontakte} gruppen={gruppen} />
      </Block>
      <Block titel="Gruppen" text="Überschriften über den Kontaktpersonen, in dieser Reihenfolge. Eine Gruppe ohne Kontakte erscheint nicht auf der Seite.">
        <GruppenManager items={gruppen} setItems={setGruppen} kontakte={kontakte} />
      </Block>
    </>
  );
}

function KontakteManager({ items, setItems, gruppen }: {
  items: KontaktRecord[];
  setItems: React.Dispatch<React.SetStateAction<KontaktRecord[]>>;
  gruppen: KontaktgruppeRecord[];
}) {
  const [dialog, setDialog] = React.useState<KontaktRecord | "neu" | null>(null);

  // Die Website zeigt die Gruppen nacheinander. Die Sortierung speichert weiterhin eine einzige Liste.
  const gruppiert = new Map(gruppen.map((g) => [g.id, [] as KontaktRecord[]]));
  const ohneGruppe: KontaktRecord[] = [];
  for (const item of items) (gruppiert.get(item.gruppe) ?? ohneGruppe).push(item);
  const zeilen = [...gruppiert.values(), ohneGruppe].flatMap((liste) =>
    liste.map((it, rang) => ({ it, rang, anzahl: liste.length }))
  );
  const { move, gesperrt } = useReihenfolge(zeilen.map(({ it }) => it), setItems, "kontakte");
  const { run } = useSaveAction();
  const del = async (it: KontaktRecord) => {
    if (!window.confirm(`«${it.name}» löschen?`)) return;
    if (await run(() => cockpit(`kontakte/${it.id}`, "DELETE"), "Löschen fehlgeschlagen", "Gelöscht"))
      setItems((s) => s.filter((x) => x.id !== it.id));
  };

  return (
    <div className="rounded-2xl border border-dashed border-accent/30 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-muted">
          Kontakte verwalten
        </span>
        <Button size="sm" onClick={() => setDialog("neu")}>
          <Plus /> Hinzufügen
        </Button>
      </div>
      <ul className="mt-3 space-y-1.5">
        {zeilen.map(({ it, rang, anzahl }, index) => (
          <li key={it.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-ink/[0.03] px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 basis-40">
              <span className="block truncate font-semibold">{it.name}</span>
              <span className="block wrap-anywhere text-xs font-semibold text-muted">{gruppen.find((g) => g.id === it.gruppe)?.name ?? "Ohne Gruppe"} · {rang + 1} von {anzahl}</span>
              {[
                [it.email, it.email_geschuetzt],
                [telefonAnzeige(it.telefon || ""), it.telefon_geschuetzt],
              ].map(([wert, geschuetzt], i) =>
                wert ? (
                  <span key={i} className="flex items-center gap-1 text-xs text-muted">
                    <span className="truncate">{wert}</span>
                    {geschuetzt ? <Lock className="size-3 shrink-0" aria-label="nur mit Lagerpasswort" /> : null}
                  </span>
                ) : null
              )}
            </span>
            <span className="flex shrink-0 gap-1">
              <SortierPfeile name={it.name} index={rang} anzahl={anzahl} move={(_, delta) => move(index, delta)} gesperrt={gesperrt} />
              <button onClick={() => setDialog(it)} className={ICON_BUTTON} aria-label={`${it.name} bearbeiten`}>
                <Pencil className="size-4" />
              </button>
              <button onClick={() => del(it)} className="inline-flex size-10 items-center justify-center rounded-md sm:size-8 text-red-600/70 hover:bg-red-50 hover:text-red-600" aria-label={`${it.name} löschen`}>
                <Trash2 className="size-4" />
              </button>
            </span>
          </li>
        ))}
      </ul>
      {dialog && (
        <KontaktForm
          item={dialog === "neu" ? null : dialog}
          gruppen={gruppen}
          nextSort={Math.max(0, ...items.map((item) => item.sort || 0)) + 1}
          onSaved={(kontakt) => {
            setItems((alt) => [...alt.filter((x) => x.id !== kontakt.id), kontakt].sort((a, b) => a.sort - b.sort));
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function KontaktForm({
  item,
  gruppen,
  nextSort,
  onSaved,
  onClose,
}: {
  item: KontaktRecord | null;
  gruppen: KontaktgruppeRecord[];
  nextSort: number;
  onSaved: (kontakt: KontaktRecord) => void;
  onClose: () => void;
}) {
  const [name, setName] = React.useState(item?.name || "");
  const [email, setEmail] = React.useState(item?.email || "");
  const [telefon, setTelefon] = React.useState(item?.telefon || "");
  // Neue Kontakte: Angaben zuerst nur mit Lagerpasswort (Datenschutz durch Voreinstellung).
  const [emailGeschuetzt, setEmailGeschuetzt] = React.useState(item ? !!item.email_geschuetzt : true);
  const [telefonGeschuetzt, setTelefonGeschuetzt] = React.useState(item ? !!item.telefon_geschuetzt : true);
  const [gruppe, setGruppe] = React.useState(item?.gruppe || gruppen[0]?.id || "");
  const { saving, run } = useSaveAction();

  const save = async () => {
    if (!gruppen.some((g) => g.id === gruppe)) {
      toast.error("Bitte eine Gruppe wählen (oder zuerst unten eine Gruppe anlegen).");
      return;
    }
    if (!name.trim()) {
      toast.error("Bitte einen Namen eingeben.");
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("Bitte eine gültige E-Mail-Adresse eingeben oder das Feld leer lassen.");
      return;
    }
    if (telefon.trim() && !telefonGueltig(telefon.trim())) {
      toast.error("Bitte eine Telefonnummer mit mindestens drei Ziffern eingeben oder das Feld leer lassen.");
      return;
    }
    await run(async () => {
      const data = {
        name: name.trim(),
        email: email.trim(),
        telefon: telefon.trim(),
        email_geschuetzt: emailGeschuetzt,
        telefon_geschuetzt: telefonGeschuetzt,
        gruppe,
      };
      // Beim Bearbeiten nur Geändertes und den geladenen Stand: PocketBase lehnt Veraltetes ab (cockpit.js).
      onSaved(await speichern<KontaktRecord>("kontakte", item?.id,
        item ? { ...geaendert(item, data), vorher: JSON.stringify(item) } : { ...data, sort: nextSort }));
    });
  };

  return (
    <SaveDialog
      open
      onOpenChange={(o) => { if (!o) onClose(); }}
      title={item ? "Kontakt bearbeiten" : "Kontakt hinzufügen"}
      saving={saving}
      onSave={save}
    >
      <div className="space-y-2">
        <Label htmlFor="k-gruppe">Gruppe</Label>
        <select
          id="k-gruppe"
          value={gruppe}
          onChange={(e) => setGruppe(e.target.value)}
          className="flex h-12 w-full rounded-xl border border-ink/15 bg-white px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
        >
          {gruppe ? null : <option value="">Gruppe wählen</option>}
          {gruppen.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="k-name">Name</Label>
        <Input id="k-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="k-email">E-Mail</Label>
        <Input
          id="k-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          placeholder="optional"
          onChange={(e) => setEmail(e.target.value)}
        />
        <NurMitPasswort id="k-email-geschuetzt" checked={emailGeschuetzt} onChange={setEmailGeschuetzt} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="k-telefon">Telefon</Label>
        <Input
          id="k-telefon"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={telefon}
          placeholder="optional, z. B. 079 123 45 67"
          onChange={(e) => setTelefon(e.target.value)}
        />
        <NurMitPasswort id="k-telefon-geschuetzt" checked={telefonGeschuetzt} onChange={setTelefonGeschuetzt} />
      </div>
    </SaveDialog>
  );
}

function NurMitPasswort({ id, checked, onChange }: { id: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 accent-[var(--color-accent)]"
      />
      Nur mit Lagerpasswort sichtbar
    </label>
  );
}
