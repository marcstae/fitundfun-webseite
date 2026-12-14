import { ArrowUp, ArrowUpRight, MapPin, Plus, Snowflake } from "lucide-react";
import { INHALT_ICONS } from "@/features/inhalte/inhalt-icons";
import { getSeite } from "@/features/inhalte/oeffentlich";
import { type IconKey, LAGERHAUS_EINLEITUNG, LAGERHAUS_TITEL, lagerhausInhalt, mapsUrl } from "@/features/inhalte/inhaltsseiten";
import { publicFileUrl } from "@/lib/url";
import { sanitizeRichText } from "@/lib/sanitize";
import styles from "./winterplakat.module.css";

export const metadata = {
  title: "Lagerhaus",
  description: "Unser Lagerhaus in Brigels: Bettzeug, Verpflegung, Anreise und praktische Infos für unser Familienlager.",
};

function FaktSymbol({ icon }: { icon: IconKey }) {
  const Icon = INHALT_ICONS[icon];
  return ["bett", "schuhe", "essen", "mond"].includes(icon) ? (
    <svg aria-hidden="true" viewBox="0 0 80 70">
      <use href={`/lagerhaus/fakten.svg#${icon}`} />
    </svg>
  ) : <Icon aria-hidden strokeWidth={1.25} />;
}

function Themenbild({ icon, foto }: { icon?: IconKey; foto?: string }) {
  const hausbild = !icon || !["essen", "bett", "spiel"].includes(icon);
  return (
    <div aria-hidden="true" className={styles.bild} data-motiv={icon}>
      {hausbild && foto && <img src={foto} alt="" loading="lazy" className="size-full object-cover" />}
    </div>
  );
}

export default async function LagerhausPage() {
  const seite = await getSeite("lagerhaus");
  const haus = lagerhausInhalt(seite?.daten);
  const einleitung = sanitizeRichText(seite?.inhalt || LAGERHAUS_EINLEITUNG);
  const foto = seite?.bilder?.[0] ? publicFileUrl("seiten", seite.id, seite.bilder[0]) : undefined;
  const ersteInfo = haus.infos.findIndex(({ titel, text }) => titel && text);

  return (
    <div id="lagerhaus" className={styles.seite}>
      <header className={styles.plakat}>
        <div className={styles.titel}>
          <p className="flex items-center gap-2.5 text-xs font-bold tracking-[0.14em] uppercase lg:text-[1vw]">
            <Snowflake className="size-5 shrink-0" aria-hidden />
            {seite?.titel || LAGERHAUS_TITEL}
          </p>
          <h1>{haus.name}</h1>
          <p className="flex items-center gap-1.5 font-semibold">
            <MapPin className="size-[1.15em] shrink-0" aria-hidden />
            {haus.adresse}
          </p>
        </div>
        <div className={styles.links}>
          <a href={mapsUrl(haus)} target="_blank" rel="noopener noreferrer" className={styles.route}>
            Route planen <ArrowUpRight aria-hidden />
          </a>
          {haus.website && (
            <a href={haus.website} target="_blank" rel="noopener noreferrer">
              Website des Hauses <ArrowUpRight aria-hidden />
            </a>
          )}
        </div>
      </header>

      {haus.fakten.length > 0 && (
        <ul aria-label="Kurzfakten" className={styles.fakten}>
          {haus.fakten.map(({ icon, titel, text }, index) => (
            <li key={index}>
              <FaktSymbol icon={icon} />
              {titel && <h2>{titel}</h2>}
              {text && <p>{text}</p>}
            </li>
          ))}
        </ul>
      )}

      <div className={styles.infos}>
        <Themenbild foto={foto} />
        <div>
          {haus.infos.length > 0 && <h2>{haus.infosTitel}</h2>}
          <div className="richtext my-5" dangerouslySetInnerHTML={{ __html: einleitung }} />
          {haus.infos.map(({ icon, titel, text }, index) => {
            const Icon = INHALT_ICONS[icon];
            const label = <><Icon className="size-5 shrink-0" aria-hidden />{titel || text}</>;
            if (!titel || !text) return <p key={index} className={styles.zeile}>{label}</p>;
            return (
              <details key={index} name="lagerhaus" open={index === ersteInfo}>
                <summary className={styles.zeile}>
                  {label}
                  <Plus className="ml-auto size-5 shrink-0" aria-hidden />
                </summary>
                <p className="pb-5">{text}</p>
                <Themenbild icon={icon} foto={foto} />
              </details>
            );
          })}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-ink/20 py-7 text-sm">
        {haus.hinweis && <p className="max-w-prose">{haus.hinweis}</p>}
        <a href="#lagerhaus" className="inline-flex min-h-11 items-center gap-2 font-bold hover:underline">
          Nach oben <ArrowUp className="size-4" aria-hidden />
        </a>
      </footer>
    </div>
  );
}
