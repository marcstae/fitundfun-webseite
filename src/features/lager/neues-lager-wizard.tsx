"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { lagerzeitFehler } from "@/lib/datum";
import { cockpit } from "@/lib/cockpit";
import { lagerPfad } from "@/lib/pfade";
import { Button } from "@/components/ui/button";
import { SaveDialog, useSaveAction } from "@/components/edit/save-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** "Neues Lager anlegen" — 2-Schritt-Wizard (Jahr + Daten). */
export function NeuesLagerButton({ nextJahr }: { nextJahr: number }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [jahr, setJahr] = React.useState(String(nextJahr));
  const [von, setVon] = React.useState("");
  const [bis, setBis] = React.useState("");
  const { saving, run } = useSaveAction();

  const submit = async () => {
    const j = Number(jahr);
    const fehler = lagerzeitFehler(j, von, bis);
    if (fehler) {
      toast.error(fehler);
      return;
    }
    let createdId = "";
    const ok = await run(
      async () => {
        const created = await cockpit<{ id: string }>("lager", "POST", {
          jahr: j,
          titel: `Lager ${j}`,
          datum_von: von ? new Date(von).toISOString() : "",
          datum_bis: bis ? new Date(bis).toISOString() : "",
          beschreibung: "",
          youtube_url: "",
          quelle_url: "",
          teilnehmer: null,
          aktivitaeten: [],
          status: "entwurf",
        });
        createdId = created.id;
      },
      "Anlegen fehlgeschlagen — existiert das Jahr bereits?"
    );
    if (ok) {
      setOpen(false);
      setJahr(String(nextJahr));
      setVon("");
      setBis("");
      router.push(lagerPfad(createdId));
    }
  };

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="w-full sm:w-auto">
        <Plus /> Neues Lager anlegen
      </Button>
      <SaveDialog
        open={open}
        onOpenChange={setOpen}
        title="Neues Lager anlegen"
        description="Das Lager wird als Entwurf angelegt und ist noch nicht öffentlich."
        saveLabel="Lager anlegen"
        saving={saving}
        onSave={submit}
      >
        <div className="space-y-2">
          <Label htmlFor="nl-jahr">Jahr</Label>
          <Input
            id="nl-jahr"
            type="number"
            min={1900}
            max={2100}
            inputMode="numeric"
            placeholder={String(nextJahr)}
            value={jahr}
            onChange={(e) => setJahr(e.target.value)}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="nl-von">Datum von (optional)</Label>
            <Input
              id="nl-von"
              type="date"
              value={von}
              onChange={(e) => setVon(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nl-bis">Datum bis (optional)</Label>
            <Input
              id="nl-bis"
              type="date"
              value={bis}
              onChange={(e) => setBis(e.target.value)}
            />
          </div>
        </div>
        <p className="text-xs text-muted">
          Titel wird automatisch auf «Lager {jahr || nextJahr}» gesetzt und kann
          später angepasst werden. Der Zeitraum kann ebenfalls später erfasst werden.
        </p>
      </SaveDialog>
    </>
  );
}
