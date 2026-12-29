# Aufbau

Wie die Teile zusammenspielen, wo welche Daten liegen und wie sie geschützt sind. Das Bild dazu steht im [README](../README.md#durch-den-tunnel-ins-lagerhaus), die Begründungen stehen in den [Entscheidungen](entscheidungen.md).

## Verzeichnisse

```text
src/app         Routen für Website, Cockpit und API
src/features    Fachbereiche: anmeldung, auth, backups, dokumente, familie, inhalte, lager, planung, post, rechnung, rundmail, statistik
src/components  gemeinsame Oberfläche
src/lib         gemeinsame Hilfsfunktionen, dazu das Gerüst der PDFs
pb              PocketBase mit Migrationen und Hooks
tests           Prüfungen mit Datenbank und Browser
scripts         Testseite, Freigabe, Deploy, Datenvergleich, Bilder für Icons und Mails
docs            Aufbau, Betrieb, Entwicklung, Entscheidungen
```

## Der Weg des Zimmerplans

1. **Im Cockpit.** Der [Dokumenteditor](../src/features/dokumente/dokument-editor.tsx) schickt die neue Datei zusammen mit dem Stand, den die Lagerleitung vor sich hatte. Der [Webdienst](../src/app/api/cockpit/%5B...pfad%5D/route.ts) prüft Herkunft und Sitzung und reicht den Upload weiter.
2. **In PocketBase.** Ein [Hook](../pb/pb_hooks/cockpit.js) vergleicht diesen Stand innerhalb der Schreibtransaktion mit der Datenbank. Hat inzwischen jemand die Datei ersetzt, antwortet er mit `409 Conflict`. Das Cockpit meldet es, und die Eingabe bleibt stehen. Sonst kommt die neue Datei an denselben Eintrag. Seine ID bleibt gleich.
3. **Auf der Website.** Nach dem Speichern verwirft der Webdienst den [Zwischenspeicher](../src/lib/cache.ts) der öffentlichen Seiten.
4. **Beim Antippen.** Der [Download](../src/features/dokumente/download.ts) sucht das Dokument über die ID. Der Dateiname dient nur der Lesbarkeit. Fehlt die Freischaltung, leitet `303 See Other` zum Lagerpasswort und merkt sich das Ziel.
5. **Auf dem Handy.** Der Webdienst reicht die Datei durch. Zugangstoken und interne Adresse bleiben auf dem Server. Mit `max-age=0` fragt der Browser beim nächsten Öffnen wieder nach.

Ältere Links mit `dokumente_intern` [funktionieren weiter](../src/features/dokumente/links.ts), auch wenn sich die Sichtbarkeit ändert.

## Der Weg einer Anmeldung

1. **Am Handy.** Das [Formular](../src/features/anmeldung/formular.tsx) behält Eingaben bis zum Absenden auf dem Gerät. Adressvorschläge holt der [Webdienst](../src/app/api/adresse/route.ts) bei swisstopo.
2. **Beim Absenden.** Die [Prüfung](../src/features/anmeldung/personen.ts) aus dem Formular läuft auf dem Server nochmals. Er erzeugt das PDF und übergibt alles PocketBase. Der [Hook](../pb/pb_hooks/anmeldung.pb.js) speichert Anmeldung, PDF und Mails zusammen oder gar nicht. Eine Kennung je Formular macht aus einem Doppelklick eine einzige Anmeldung.
3. **Im Ausgangskorb.** Der [Versand](../src/features/post/versand.ts) versucht es bei Störungen bis zu fünfmal erneut. Ist offen, ob eine Mail ankam, steht sie im Cockpit auf «unklar», und die Lagerleitung entscheidet.
4. **Im Cockpit.** Alles zu einem Lager liegt unter diesem Lager, und eine [einzige Regel](../src/features/planung/stand.ts) sagt, ob die Anmeldung offen ist oder was noch fehlt. Die Lagerleitung bestätigt jede Anmeldung einzeln. Damit entsteht der Entwurf der [Rechnung](../src/features/rechnung/lage.ts) von selbst und folgt Preisen und Angaben, bis ihn jemand von Hand ändert. Senden lässt er sich erst, wenn ihn die Lagerleitung einzeln geprüft hat, nach jeder Änderung von Neuem. Danach ist sie [unveränderlich](../pb/pb_hooks/rechnung.pb.js), eine Korrektur läuft über Storno und neue Rechnung.

## Wo welche Daten liegen und wie lange

| Ort | Inhalt und Lebensdauer |
| --- | --- |
| Browser | Ein signiertes Cookie für die [Freischaltung](../src/features/auth/family-access.ts), höchstens 400 Tage ab dem letzten geöffneten Dokument mit Schloss. Es enthält das Lagerpasswort nicht. Die [Cockpit-Sitzung](../src/features/auth/actions.ts) läuft nach sieben Tagen ab, wenn sie nicht erneuert wird. |
| Webdienst | Öffentliche Listen für bis zu fünf Minuten sowie die letzten Schnee- und Pistenwerte. Geschützte Angaben gehören nicht in diesen Zwischenspeicher. Antworten die fremden Dienste nicht, erscheint die Lagerseite ohne [Messwert](../src/features/lager/schnee.ts), die Links zum [Pistenbericht](../src/features/lager/pisten.ts) bleiben. |
| PocketBase | Lager, Dokumente, Archivfotos, Kontakte, Anmeldungen, Rechnungen, Mails, Adressbuch und Statistik in SQLite und im Dateispeicher unter `pb_data`. |
| Immich | Die Fotos ab 2023. Die Website kennt nur den Link zum Album, es öffnet sich direkt im Browser. |
| Sicherungen | Standardmässig täglich um 03.00 Uhr ein ZIP mit Datenbank und Dateien. Vor jedem Deploy kommt eine eigene Kopie dazu. |

**Anmeldungen:** 60 Tage nach dem Lager löscht PocketBase Allergien, PDFs und die Mails zur Anmeldung, nach zwei Jahren die ganze Anmeldung. Rechnungen bleiben. In Sicherungen verschwinden die Angaben erst mit deren Ablauf.

**Statistik:** Sie speichert unter anderem IP-Adresse, Browserkennung, Ort und Netz. Am 1. Oktober beginnt eine neue Saison. Dann löscht PocketBase die IP-Adressen und den Schlüssel der alten Besucherkennungen. Die übrigen Angaben bleiben standardmässig für die laufende und zwei abgeschlossene Saisons.

## Wie die Angaben geschützt sind

| Situation | Was passiert |
| --- | --- |
| Jemand leitet den Link zum Zimmerplan weiter. | Ohne Freischaltung erscheint die Passwortabfrage. |
| Jemand probiert Passwörter durch. | Pro IP-Adresse sind zehn Fehlversuche in einer Stunde möglich, für alle zusammen fünfzig. |
| Das Lagerpasswort ist in falsche Hände geraten. | Die Lagerleitung setzt ein neues. Alle bisherigen Freischaltungen enden sofort. |
| Eine alte Sicherung wird eingespielt. | Es gilt das Lagerpasswort aus der Sicherung. Alle Geräte müssen sich neu freischalten. |
| Eine Anfrage kommt aus einem anderen Land. | Cloudflare lässt die Schweiz, Liechtenstein, Deutschland, Österreich, Frankreich und Italien durch. Verifizierte Suchmaschinen dürfen zusätzlich zugreifen. |
| Jemand fragt PocketBase direkt nach Anmeldungen. | Weder ohne Konto noch mit dem Familienkonto lassen sich Anmeldungen, Rechnungen, Mails oder Adressen lesen. |

PocketBase speichert das Lagerpasswort als scrypt-Hash. Damit die Lagerleitung es im Konto nachsehen kann, liegt daneben eine verschlüsselte Fassung. Wer den Server verwaltet, kann auf die gespeicherten Daten zugreifen.
