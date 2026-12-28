"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Archivfoto } from "@/lib/pb-types";

export function Fotogalerie({ fotos, jahr, loeschen }: {
  fotos: Archivfoto[];
  jahr: number;
  loeschen?: (id: string) => Promise<boolean>;
}) {
  const [alle, setAlle] = useState(false);
  const [auswahl, setAuswahl] = useState<string>();
  const ausloeser = useRef<HTMLButtonElement | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const index = fotos.findIndex((foto) => foto.id === auswahl);
  const foto = fotos[index];
  const wechseln = (schritt: number) => setAuswahl(fotos[(index + schritt + fotos.length) % fotos.length].id);
  const titel = (bild: Archivfoto, i: number) => `${bild.gruppe || "Lager " + jahr}, Foto ${i + 1} von ${fotos.length}`;

  if (!fotos.length) return null;
  return (
    <div className="@container">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2 @3xl:grid-cols-6">
        {(alle ? fotos : fotos.slice(0, 6)).map((bild, i) => (
          <button key={bild.id} type="button" aria-label={titel(bild, i)} aria-haspopup="dialog"
            className="aspect-[4/3] overflow-hidden rounded-xl bg-ink/5 focus-visible:outline-2 focus-visible:outline-accent"
            onClick={(e) => { ausloeser.current = e.currentTarget; setAuswahl(bild.id); }}>
            <img loading="lazy" src={`/api/archivfoto/${bild.id}?klein`} alt="" className="size-full object-cover" />
          </button>
        ))}
      </div>
      {fotos.length > 6 && (
        <button type="button" aria-expanded={alle} onClick={() => setAlle(!alle)}
          className="mt-2 min-h-11 w-full rounded-xl bg-white px-3 text-sm font-bold text-accent hover:bg-accent/5">
          {alle ? "Weniger anzeigen" : `Alle ${fotos.length} Fotos anzeigen`}
        </button>
      )}
      <Dialog open={!!foto} onOpenChange={(offen) => { if (!offen) setAuswahl(undefined); }}>
        {foto && (
          <DialogContent className="flex h-[92%] flex-col gap-3 px-3 pt-4 sm:max-w-5xl sm:p-4"
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              ausloeser.current?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                wechseln(e.key === "ArrowLeft" ? -1 : 1);
              }
            }}>
            <DialogTitle className="px-1 pr-12">Lager {jahr}</DialogTitle>
            <DialogDescription className="sr-only">Mit den Pfeiltasten oder durch Wischen blättern.</DialogDescription>
            <div className="min-h-0 flex-1 touch-pan-y touch-pinch-zoom overflow-hidden rounded-xl bg-ink"
              onTouchStart={(e) => {
                const t = e.touches[0];
                start.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
              }}
              onTouchEnd={(e) => {
                if (!start.current) return;
                const t = e.changedTouches[0];
                const dx = t.clientX - start.current.x;
                if (Math.abs(dx) > Math.max(45, Math.abs(t.clientY - start.current.y))) wechseln(dx < 0 ? 1 : -1);
                start.current = null;
              }}>
              <img key={foto.id} src={`/api/archivfoto/${foto.id}`} alt={titel(foto, index)} className="size-full object-contain text-white" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <button type="button" aria-label="Vorheriges Foto" disabled={fotos.length < 2} onClick={() => wechseln(-1)} className={PFEIL}>
                <ChevronLeft aria-hidden />
              </button>
              <p className="min-w-0 text-center text-sm font-bold text-ink" aria-live="polite" aria-atomic="true">
                {foto.gruppe && <span className="block truncate">{foto.gruppe}</span>}
                <span className="text-muted tabular-nums">{index + 1} von {fotos.length}</span>
              </p>
              <button type="button" aria-label="Nächstes Foto" disabled={fotos.length < 2} onClick={() => wechseln(1)} className={PFEIL}>
                <ChevronRight aria-hidden />
              </button>
            </div>
            {loeschen && (
              <button type="button" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-50 font-bold text-red-800"
                onClick={async () => { if (await loeschen(foto.id)) setAuswahl(undefined); }}>
                <Trash2 className="size-4" aria-hidden /> Foto löschen
              </button>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

const PFEIL = "grid size-12 shrink-0 place-items-center rounded-full bg-ink text-white hover:bg-accent disabled:invisible";
