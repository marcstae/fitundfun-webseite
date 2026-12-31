"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArchiveRestore, DatabaseBackup, Download, HardDrive, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { abmelden, sitzungErneuern } from "@/features/auth/actions";
import { ZeitplanFormular } from "./zeitplan-formular";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  alterUnbekannt,
  backupArt,
  cronAusZeitplan,
  groesseText,
  restoreErgebnis,
  type BackupDatei,
  type BackupStand,
  type Zeitplan,
} from "./zeitplan";
import { cockpit } from "@/lib/cockpit";

const datumText = (iso: string) =>
  new Date(iso).toLocaleString("de-CH", { timeZone: "Europe/Zurich", dateStyle: "medium", timeStyle: "short" });

function fehlerText(error: unknown, ersatz: string): string {
  const fehler = error as { status?: number; response?: { message?: string } };
  if (fehler?.status === 401 || fehler?.status === 403) return "Sitzung abgelaufen. Bitte neu anmelden.";
  if (fehler?.status === 413) {
    return "Die Datei ist zu gross für den Upload übers Internet (Cloudflare lässt höchstens 100 MB durch). Lege sie direkt in den Backup-Ordner auf dem Server, dann erscheint sie hier.";
  }
  return fehler?.response?.message || ersatz;
}

const backupStand = () => cockpit<BackupStand>("backup", "GET");

/** Nach dem Auslösen: warten, bis PocketBase neu gestartet ist und das Ergebnis meldet. */
async function warteAufErgebnis(vorher: BackupStand, name: string): Promise<"ok" | "fehler" | "unklar" | "abgemeldet"> {
  const ende = Date.now() + 10 * 60 * 1000;
  while (Date.now() < ende) {
    await new Promise((weiter) => setTimeout(weiter, 1500));
    try {
      const ergebnis = restoreErgebnis(vorher, await backupStand(), name);
      if (ergebnis) return ergebnis;
    } catch (error) {
      // Das Konto hat im Backup ein anderes Passwort oder fehlt, oder die Sitzung ist abgelaufen.
      if ([401, 403].includes((error as { status?: number }).status ?? 0)) return "abgemeldet";
      // sonst: PocketBase startet gerade neu
    }
  }
  return "unklar";
}

/** `neueres`: wann Einträge entstanden sind, die ein älteres Backup nicht enthält, je Art. */
export function BackupVerwaltung({ neueres }: { neueres: [art: string, erstellt: string[]][] }) {
  const router = useRouter();
  const [stand, setStand] = React.useState<BackupStand | null>(null);
  const [ladeFehler, setLadeFehler] = React.useState(false);
  const [beschaeftigt, setBeschaeftigt] = React.useState<"" | "sichern" | "hochladen" | "zeitplan" | "wiederherstellen">("");
  const [ziel, setZiel] = React.useState<BackupDatei | null>(null);
  const dateiFeld = React.useRef<HTMLInputElement>(null);

  const laden = React.useCallback(async () => {
    try {
      const neu = await backupStand();
      neu.backups.sort((a, b) => b.datum.localeCompare(a.datum));
      setStand(neu);
      setLadeFehler(false);
    } catch {
      setLadeFehler(true);
    }
  }, []);

  React.useEffect(() => {
    void laden();
  }, [laden]);

  const gesperrt = !!beschaeftigt || !!stand?.laeuft;
  const verloren = neueres.map(([art, erstellt]) => [art, erstellt.filter((zeit) => ziel && Date.parse(zeit) > Date.parse(ziel.datum)).length] as const).filter(([, n]) => n).map(([art, n]) => `${art} (${n})`);
  const letztes = stand?.backups.find((b) => !alterUnbekannt(b.name));
  const quelle = stand?.backups.find((b) => b.name === stand.wiederhergestellt);

  const jetztSichern = async () => {
    setBeschaeftigt("sichern");
    try {
      await cockpit("backup", "POST");
      toast.success("Backup erstellt.");
      await laden();
    } catch (error) {
      toast.error(fehlerText(error, "Backup fehlgeschlagen."));
    } finally {
      setBeschaeftigt("");
    }
  };

  const hochladen = async (datei: File | undefined) => {
    if (!datei) return;
    setBeschaeftigt("hochladen");
    try {
      const daten = new FormData();
      daten.append("datei", datei);
      await cockpit("backup/hochladen", "POST", daten);
      toast.success("Backup hochgeladen. Es steht jetzt in der Liste.");
      await laden();
    } catch (error) {
      toast.error(fehlerText(error, "Hochladen fehlgeschlagen."));
    } finally {
      setBeschaeftigt("");
      if (dateiFeld.current) dateiFeld.current.value = "";
    }
  };

  const zeitplanSpeichern = async (plan: Zeitplan & { behalten: number }) => {
    setBeschaeftigt("zeitplan");
    try {
      await cockpit("backup/zeitplan", "PUT", { cron: cronAusZeitplan(plan), behalten: plan.behalten });
      toast.success(plan.rhythmus === "aus" ? "Automatische Backups ausgeschaltet." : "Zeitplan gespeichert.");
      await laden();
      return true;
    } catch (error) {
      toast.error(fehlerText(error, "Zeitplan konnte nicht gespeichert werden."));
      return false;
    } finally {
      setBeschaeftigt("");
    }
  };

  const herunterladen = async (datei: BackupDatei) => {
    try {
      // Fehlt die Datei (z. B. in einem anderen Tab gelöscht), zeigte der Browser sonst eine Fehlerseite.
      const aktuell = await backupStand();
      if (!aktuell.backups.some((b) => b.name === datei.name)) {
        toast.error("Dieses Backup gibt es nicht mehr.");
        await laden();
        return;
      }
      const link = document.createElement("a");
      link.href = `/api/cockpit/backup/${encodeURIComponent(datei.name)}`;
      link.download = datei.name;
      link.click();
    } catch {
      toast.error("Download fehlgeschlagen. Bitte neu anmelden und nochmals versuchen.");
    }
  };

  const loeschen = async (datei: BackupDatei) => {
    if (!window.confirm(`Backup vom ${datumText(datei.datum)} löschen? Das lässt sich nicht rückgängig machen.`)) return;
    try {
      await cockpit(`backup/${encodeURIComponent(datei.name)}`, "DELETE");
      toast.success("Backup gelöscht.");
      await laden();
    } catch (error) {
      toast.error(fehlerText(error, "Löschen fehlgeschlagen."));
    }
  };

  const wiederherstellen = async () => {
    if (!ziel || !stand) return;
    setBeschaeftigt("wiederherstellen");
    try {
      await cockpit(`backup/${encodeURIComponent(ziel.name)}/wiederherstellen`, "POST");
    } catch (error) {
      // 4xx: abgelehnt, bevor etwas geschah. Bei Netzfehler oder 5xx kann sie trotzdem laufen: unten nachsehen.
      const status = (error as { status?: number }).status ?? 0;
      if (status >= 400 && status < 500) {
        toast.error(fehlerText(error, "Wiederherstellen fehlgeschlagen. Die Daten sind unverändert."));
        setBeschaeftigt("");
        return;
      }
    }
    setZiel(null);
    const ergebnis = await warteAufErgebnis(stand, ziel.name);
    if (ergebnis === "fehler" || ergebnis === "unklar") {
      if (ergebnis === "fehler") toast.error("Wiederherstellen fehlgeschlagen. Die Daten sind unverändert. Ist die Datei ein Backup dieser Website?");
      else toast.warning("Ob die Wiederherstellung geklappt hat, ist unklar. Bitte zuerst den Stand der Website prüfen und erst dann nochmals versuchen.", { duration: 10000 });
      setBeschaeftigt("");
      await laden();
      return;
    }
    // Gilt das Konto im wiederhergestellten Stand noch? Sonst neu anmelden.
    if (ergebnis === "abgemeldet" || !(await sitzungErneuern().catch(() => null))) {
      if (ergebnis === "ok") toast.success("Wiederhergestellt. Bitte mit dem Passwort anmelden, das zum Zeitpunkt des Backups galt.", { duration: 10000 });
      else toast.warning("Bitte neu anmelden, nach einer Wiederherstellung mit dem damaligen Passwort. Unter «Backups» steht dann, ob sie geklappt hat.", { duration: 10000 });
      await abmelden();
      router.replace("/login?redirect=/admin/backups");
      router.refresh();
      return;
    }
    toast.success("Wiederhergestellt. Die Website zeigt jetzt diesen Stand.");
    setBeschaeftigt("");
    await laden();
    router.refresh();
  };

  if (!stand) {
    return (
      <p role="status" className="rounded-xl bg-white p-5 text-sm font-semibold text-muted">
        {ladeFehler ? "Backups konnten nicht geladen werden. Läuft PocketBase?" : "Lädt…"}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {beschaeftigt === "wiederherstellen" || stand.laeuft ? (
        <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          {beschaeftigt === "wiederherstellen"
            ? "Wird wiederhergestellt… Bitte diese Seite offen lassen. Die Website ist einige Sekunden nicht erreichbar."
            : "Gerade läuft ein Backup. Bitte kurz warten."}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-8">
          <HardDrive className="size-7 text-accent" />
          <h2 className="mt-4 font-display text-2xl text-ink">Jetzt sichern</h2>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-muted">
            Ein Backup enthält alles: Texte, Lager, Kontakte, Einstellungen wie Akzentfarben, Konten, das Lagerpasswort und
            alle Dateien wie Dokumente, Bilder und das Video. Die Website bleibt dabei online.
          </p>
          <dl className="mt-5 space-y-2 text-sm">
            <div>
              <dt className="font-bold text-ink">Speicherort auf dem Server</dt>
              <dd className="break-all font-mono text-xs text-muted">{stand.ort || "pb_data/backups"}</dd>
            </div>
            <div>
              <dt className="font-bold text-ink">Letztes Backup</dt>
              <dd className="text-muted">{letztes ? `${datumText(letztes.datum)} · ${backupArt(letztes.name)}` : "noch keines"}</dd>
            </div>
            {stand.wiederhergestellt ? (
              <div>
                <dt className="font-bold text-ink">Zuletzt wiederhergestellt</dt>
                <dd className="text-muted">{quelle ? `${alterUnbekannt(quelle.name) ? "Dazugekommen am" : "Stand vom"} ${datumText(quelle.datum)} · ${backupArt(quelle.name)}` : stand.wiederhergestellt}</dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={jetztSichern} disabled={gesperrt}>
              <DatabaseBackup /> {beschaeftigt === "sichern" ? "Sichert…" : "Jetzt sichern"}
            </Button>
            <Button variant="outline" onClick={() => dateiFeld.current?.click()} disabled={gesperrt}>
              <Upload /> {beschaeftigt === "hochladen" ? "Lädt hoch…" : "Backup hochladen"}
            </Button>
            <input
              ref={dateiFeld}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              aria-label="Backup-Datei (.zip) hochladen"
              onChange={(event) => void hochladen(event.target.files?.[0])}
            />
          </div>
        </section>

        {/* Erst nach dem Neustart mit den wiederhergestellten Daten das Formular zurücksetzen. */}
        <ZeitplanFormular
          key={stand.gestartet}
          stand={stand}
          gesperrt={gesperrt}
          speichert={beschaeftigt === "zeitplan"}
          speichern={zeitplanSpeichern}
        />
      </div>

      <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-8">
        <ArchiveRestore className="size-7 text-accent" />
        <h2 className="mt-4 font-display text-2xl text-ink">Vorhandene Backups</h2>
        {stand.backups.length === 0 ? (
          <p className="mt-2 text-sm font-semibold text-muted">Noch keine Backups.</p>
        ) : (
          <ul className="mt-4 divide-y divide-ink/10">
            {stand.backups.map((datei) => (
              <li key={datei.name} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="font-bold text-ink">{datumText(datei.datum)}</p>
                  <p className="text-sm text-muted">
                    {backupArt(datei.name)} · {groesseText(datei.groesse)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => herunterladen(datei)} disabled={gesperrt}>
                    <Download /> Herunterladen
                  </Button>
                  <Button size="sm" variant="subtle" onClick={() => setZiel(datei)} disabled={gesperrt}>
                    <ArchiveRestore /> Wiederherstellen
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => loeschen(datei)} disabled={gesperrt} aria-label={`Backup vom ${datumText(datei.datum)} löschen`}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={!!ziel} onOpenChange={(offen) => !offen && beschaeftigt !== "wiederherstellen" && setZiel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Backup wiederherstellen?</DialogTitle>
            {ziel ? (
              <DialogDescription className="mt-1">
                {alterUnbekannt(ziel.name) ? "Dazugekommen am" : "Stand vom"} {datumText(ziel.datum)} ({backupArt(ziel.name)}, {groesseText(ziel.groesse)}).
              </DialogDescription>
            ) : null}
          </DialogHeader>
          <ul className="list-disc space-y-2 pl-5 text-sm font-semibold leading-relaxed text-ink">
            {ziel && alterUnbekannt(ziel.name) ? <li className="text-red-800">Wie alt der Inhalt ist, zeigt diese Liste nicht. Alle Anmeldungen und Rechnungen, die seither dazukamen, sind danach weg. Anmeldungen vorher als Excel sichern.</li> : verloren.length ? <li className="text-red-800">Neuer als dieses Backup und danach weg: {verloren.join(", ")}. Anmeldungen vorher als Excel sichern.</li> : null}
            <li>Die ganze Website geht auf diesen Stand zurück: Inhalte, Dokumente, Einstellungen, Konten und Lagerpasswort. Spätere Änderungen gehen verloren.</li>
            <li>Vorher entsteht automatisch ein Backup des aktuellen Stands («Vor Wiederherstellung»). So lässt sich der Schritt rückgängig machen.</li>
            <li>Die Website ist einige Sekunden nicht erreichbar. Danach gilt das Admin-Passwort aus dem Backup.</li>
            <li>Alle Familien werden abgemeldet und geben das Lagerpasswort aus dem Backup einmal neu ein. Wurde es seither geändert, danach unter «Konto» wieder das neue setzen.</li>
          </ul>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setZiel(null)} disabled={beschaeftigt === "wiederherstellen"}>
              Abbrechen
            </Button>
            <Button variant="danger" onClick={wiederherstellen} disabled={beschaeftigt === "wiederherstellen"}>
              {beschaeftigt === "wiederherstellen" ? "Sichert aktuellen Stand…" : "Wiederherstellen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
