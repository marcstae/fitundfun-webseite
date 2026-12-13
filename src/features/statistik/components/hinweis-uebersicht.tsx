import type { ART } from "./hinweise";
import { DreissigTage, PasswortTage } from "./hinweis-diagramme";
import { Kennzahl } from "./kennzahlen";
import { Kasten, StatistikFehler } from "./kasten";
import { Eintrag } from "./hinweis-eintrag";
import { belege, hinweisUebersicht } from "../queries";
import { Bell, Check, KeyRound, LogIn, Users } from "lucide-react";
import { StatistikKopf } from "./kopf";
import { pbZeit } from "../formatierung";
import { ALTE_ADRESSE } from "../herkunft";
import { wochenReihe } from "../hinweise";
import { tagPlus, zuerichTag } from "../zeitraum";

/**
 * Reiter «Hinweise»: was auf der ganzen Website wichtig war. Oben Kennzahlen der letzten 30 Tage, Besucher je Tag mit
 * den Tagen der Hinweise und das Lagerpasswort je Tag; darunter jeder Hinweis als Zeile, die zur Detailansicht
 * aufklappt (Einschätzung, Einordnung, Belege, «Gesehen»).
 */
export async function HinweisUebersicht() {
  const heute = zuerichTag();
  const { daten, jahreAlle } = await hinweisUebersicht();
  if (!daten)
    return (
      <div>
        <StatistikKopf aktiv="hinweise" offen={0} />
        <StatistikFehler />
      </div>
    );

  const offen = daten.offen;
  const { details, wochen } = await belege(offen);
  const tage30 = Array.from({ length: 30 }, (_, i) => {
    const tag = tagPlus(heute, i - 29);
    return daten.tage30.find((t) => t.tag === tag) ?? { tag, besucher: 0, alt: 0 };
  });
  const passwort30 = tage30.map(({ tag }) =>
    daten.passwortTage.find((t) => t.tag === tag) ?? { tag, richtig: 0, falsch: 0, geraete: 0, mitRichtig: 0, falschVon: "" }
  );
  const besuche = tage30.reduce((s, t) => s + t.besucher, 0);
  const alt = tage30.reduce((s, t) => s + t.alt, 0);
  const marker = new Map<string, (keyof typeof ART)[]>();
  for (const h of [...offen, ...daten.gesehen]) {
    const tag = h.art === "person" ? zuerichTag(pbZeit(h.person.letzter)) : h.art === "woche" ? h.woche.montag : h.tag.tag;
    const art = h.art === "person" ? h.gruende[0].art : h.art;
    marker.set(tag, [...(marker.get(tag) ?? []), art]);
  }
  const alleWochen = wochenReihe(daten.wochen, heute);

  return (
    <div>
      <StatistikKopf aktiv="hinweise" offen={offen.length} />
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">
        Was auf der Website vom Üblichen abweicht, mit allem zur Einordnung. Meist steckt eine Lagerfamilie oder eine Mail an die Familien dahinter. «Gesehen» blendet einen Hinweis aus, bis sich daran etwas ändert.
        {daten.gekuerzt ? ` Es sind nur die ${daten.personen.length} zuletzt aktiven Personen mit Lagerpasswort berücksichtigt.` : ""}
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl icon={Bell} titel="Neue Hinweise" wert={offen.length} unter={offen.length ? "unten zum Ansehen" : "alles angeschaut"} kachel={offen.length ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"} />
        <Kennzahl icon={Users} titel="Besuche" wert={besuche} unter="letzte 30 Tage, je Person und Tag" kachel="bg-sky-100 text-sky-800" />
        <Kennzahl
          icon={LogIn}
          titel="Über die alte Adresse"
          wert={!besuche ? "–" : alt && alt / besuche < 0.005 ? "< 1 %" : `${Math.round((alt / besuche) * 100)} %`}
          unter={`${alt} ${alt === 1 ? "Besuch" : "Besuche"} über ${ALTE_ADRESSE}`}
          kachel="bg-orange-100 text-orange-800"
        />
        <Kennzahl icon={KeyRound} titel="Falsche Lagerpasswörter" wert={passwort30.reduce((s, t) => s + t.falsch, 0)} unter="letzte 30 Tage" kachel="bg-orange-100 text-orange-800" />
      </dl>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Kasten ansicht="hinweise" titel="Die letzten 30 Tage" text="Besucher je Tag, darunter die Tage mit einem Hinweis. Klick auf einen Tag zeigt, wer was gemacht hat.">
          <DreissigTage tage={tage30} marker={marker} />
        </Kasten>
        <Kasten ansicht="hinweise" titel="Lagerpasswort, letzte 30 Tage" text="Eingaben pro Tag. Viele falsche auf einmal würden heissen, dass jemand rät.">
          <PasswortTage tage={passwort30} />
        </Kasten>
      </div>

      <section aria-labelledby="hinweise-titel" className="mt-8">
        <h2 id="hinweise-titel" className="flex items-center gap-2 font-display text-2xl text-ink">
          Hinweise {offen.length ? <span className="rounded-full bg-ink px-2.5 py-0.5 font-sans text-sm font-bold text-white">{offen.length} neu</span> : null}
        </h2>
        {offen.length ? (
          <ul className="mt-4 space-y-3">
            {offen.map((h, i) => (
              <li key={h.schluessel}>
                <Eintrag h={h} offen={i === 0} detail={details[i]} woche={wochen[i]} jahreAlle={jahreAlle} alleWochen={alleWochen} tage={passwort30} personen={daten.personen} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 flex items-center gap-3 rounded-[1.25rem] border border-emerald-200 bg-emerald-50/60 p-5 text-sm font-semibold text-emerald-900">
            <Check className="size-5" aria-hidden /> Keine neuen Hinweise. Alles Ungewöhnliche ist angeschaut.
          </p>
        )}
        {daten.gesehen.length ? (
          <>
            <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-muted">Bereits gesehen ({daten.gesehen.length})</h3>
            <ul className="mt-2 space-y-2">
              {daten.gesehen.map((h) => (
                <li key={h.schluessel}>
                  <Eintrag h={h} gesehen={h.gesehen} jahreAlle={jahreAlle} alleWochen={alleWochen} tage={passwort30} personen={daten.personen} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  );
}
