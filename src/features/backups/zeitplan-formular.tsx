import { CalendarClock } from "lucide-react";
import { useFormular } from "@/components/edit/save-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WOCHENTAGE, zeitplanAusCron, type BackupStand, type Rhythmus, type Zeitplan } from "./zeitplan";

const SELECT =
  "flex h-12 w-full rounded-xl border border-ink/15 bg-white px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

export function ZeitplanFormular({ stand, gesperrt, speichert, speichern }: {
  stand: BackupStand;
  gesperrt: boolean;
  speichert: boolean;
  speichern: (plan: Zeitplan & { behalten: number }) => Promise<boolean>;
}) {
  const plan = zeitplanAusCron(stand.cron);
  const { wert: zeitplan, setWert: setZeitplan, dirty, nachSpeichern } = useFormular({
    ...(plan ?? { rhythmus: "taeglich" as const, uhrzeit: "03:00", wochentag: 0 }),
    behalten: stand.behalten || 7,
  });
  const { rhythmus, uhrzeit, wochentag, behalten } = zeitplan;

  async function absenden(event: React.FormEvent) {
    event.preventDefault();
    const plan = rhythmus === "aus" ? { ...zeitplan, behalten: stand.behalten || 7 } : zeitplan;
    if (await speichern(plan)) nachSpeichern(zeitplan, plan);
  }

  return (
    <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-8">
      <CalendarClock className="size-7 text-accent" />
      <h2 className="mt-4 font-display text-2xl text-ink">Zeitplan</h2>
      <p className="mt-2 text-sm font-semibold leading-relaxed text-muted">
        Automatische Backups nach Schweizer Zeit. Ältere automatische Backups werden gelöscht, manuelle bleiben, bis du sie
        löschst.
      </p>
      {!plan ? (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          Eigener Zeitplan aus PocketBase: <code>{stand.cron}</code>. Speichern ersetzt ihn.
        </p>
      ) : null}
      <form onSubmit={absenden} className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="backup-rhythmus">Automatisch sichern</Label>
          <select id="backup-rhythmus" value={rhythmus} onChange={(event) => setZeitplan({ ...zeitplan, rhythmus: event.target.value as Rhythmus })} className={SELECT}>
            <option value="taeglich">Täglich</option>
            <option value="woechentlich">Wöchentlich</option>
            <option value="aus">Aus</option>
          </select>
        </div>
        {rhythmus === "woechentlich" ? (
          <div className="space-y-2">
            <Label htmlFor="backup-wochentag">Wochentag</Label>
            <select id="backup-wochentag" value={wochentag} onChange={(event) => setZeitplan({ ...zeitplan, wochentag: Number(event.target.value) })} className={SELECT}>
              {WOCHENTAGE.map((tag, index) => (
                <option key={tag} value={index}>{tag}</option>
              ))}
            </select>
          </div>
        ) : null}
        {rhythmus !== "aus" ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="backup-uhrzeit">Uhrzeit</Label>
              <Input id="backup-uhrzeit" type="time" required value={uhrzeit} onChange={(event) => setZeitplan({ ...zeitplan, uhrzeit: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="backup-behalten">Automatische Backups behalten</Label>
              <Input
                id="backup-behalten"
                type="number"
                inputMode="numeric"
                min={1}
                max={60}
                required
                value={behalten}
                onChange={(event) => setZeitplan({ ...zeitplan, behalten: Math.round(Number(event.target.value)) })}
              />
            </div>
          </>
        ) : null}
        <div className="sm:col-span-2">
          <Button type="submit" disabled={gesperrt || (!dirty && !!plan)}>
            {speichert ? "Speichert…" : "Zeitplan speichern"}
          </Button>
        </div>
      </form>
    </section>
  );
}
