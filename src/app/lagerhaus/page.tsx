import { ArrowUpRight, Plus } from "lucide-react";
import { INHALT_ICONS } from "@/features/inhalte/inhalt-icons";
import { getSeite } from "@/features/inhalte/oeffentlich";
import { type Eintrag, fotoDatei, type IconKey, LAGERHAUS_EINLEITUNG, lagerhausInhalt, mapsUrl, MOTIVE } from "@/features/inhalte/inhaltsseiten";
import { cn } from "@/lib/utils";
import { publicFileUrl } from "@/lib/url";
import { sanitizeRichText } from "@/lib/sanitize";

export const metadata = {
  title: "Lagerhaus",
  description: "Unser Lagerhaus in Brigels: Bettzeug, Verpflegung, Anreise und praktische Infos für unser Familienlager.",
};

// Zeilen wie in der Dokumentenliste, Knöpfe wie auf der Kontaktseite.
const ZEILE = "flex min-h-[4.5rem] items-center gap-3.5 px-3 py-3 min-[381px]:px-4";
const ZEILENTITEL = "font-semibold leading-snug text-ink min-[381px]:text-[1.02rem]";
const KNOPF =
  "inline-flex min-h-12 grow items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition sm:grow-0 sm:px-4 sm:text-base";
// Ab lg steht das Bild links neben den Hinweisen, das offene Thema deckt das Bild des ersten zu.
const BILD_LINKS = "lg:absolute lg:inset-y-4 lg:left-4 lg:h-[calc(100%-2rem)] lg:w-[calc(50%-1.5rem)]";

function Kachel({ icon }: { icon: IconKey }) {
  const Icon = INHALT_ICONS[icon];
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-[color-mix(in_srgb,var(--color-accent)_75%,var(--color-ink))]">
      <Icon className="size-[1.35rem]" aria-hidden />
    </span>
  );
}

/** Bild aus public/lagerhaus: schon fertig verkleinert, damit der Server nach einem Deploy nichts umrechnen muss. */
function Bild({ src, ...rest }: { src: string } & React.ComponentProps<"img">) {
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={src.replace(".webp", ".avif")} />
      <img src={src} alt="" {...rest} />
    </picture>
  );
}

function Themenbild({ src, className }: { src: string; className: string }) {
  const angaben = {
    src, width: 800, height: 600,
    // Beim Öffnen gleich fertig zeigen. Bis ein Foto da ist, deckt die Fläche das Bild darunter zu.
    decoding: "sync", fetchPriority: "low",
    className: cn("rounded-xl bg-sand object-cover object-[50%_25%]", BILD_LINKS, className),
  } as const;
  // Die mitgelieferten Fotos sind klein und laden im Voraus. Eigene sind grösser und laden erst beim Öffnen.
  return src.startsWith("/") ? <Bild {...angaben} /> : <img alt="" loading="lazy" {...angaben} />;
}

export default async function LagerhausPage() {
  const seite = await getSeite("lagerhaus");
  const haus = lagerhausInhalt(seite?.daten);
  const einleitung = sanitizeRichText(seite?.inhalt ?? LAGERHAUS_EINLEITUNG);
  const bildVon = (info: Eintrag) => {
    const datei = fotoDatei(seite?.bilder, info);
    return seite && datei ? publicFileUrl("seiten", seite.id, datei) : MOTIVE[info.icon];
  };
  const grundbild = haus.infos.map(bildVon).find(Boolean);
  const ersteInfo = haus.infos.findIndex(({ titel, text }) => titel && text);
  const infosTitel = haus.infos.length > 0 && haus.infosTitel;

  return (
    <div className="mx-auto max-w-6xl space-y-8 wrap-anywhere px-3 pb-10 pt-3 sm:space-y-10 sm:px-6 sm:pt-6 lg:px-8">
      <header className="@container overflow-hidden rounded-[1.25rem] bg-white drop-shadow-[0_3px_6px_rgb(24_55_86/6.5%)]">
        {/* So hoch wie der Lagerpass (lager-kopf.module.css). Auf dem Handy steht das Haus unter dem Namen, sonst rechts daneben. */}
        <div className="relative isolate overflow-hidden bg-[#b4d0dc] px-[5.15cqw] pb-[43cqw] pt-[clamp(18px,5.25cqw,34px)] sm:min-h-[30cqw] sm:pb-6 lg:min-h-[26cqw] lg:px-12 lg:pt-10">
          <Bild
            src="/lagerhaus/winterplakat.webp"
            width={1600}
            height={582}
            fetchPriority="high"
            className="absolute bottom-0 right-0 -z-10 w-[112%] max-w-none [mask-image:linear-gradient(transparent,black_4%)] sm:h-full sm:w-auto sm:[mask-image:linear-gradient(to_right,transparent,black_8%)]"
          />
          <h1 className="camp-display hyphens-auto text-[10.7cqw] leading-[1.05] text-ink sm:max-w-[47cqw] sm:text-[5.9cqw]">{haus.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2 p-3 sm:px-[5.15cqw] lg:px-12">
          <a href={mapsUrl(haus)} target="_blank" rel="noopener noreferrer" className={`${KNOPF} bg-accent text-white hover:bg-ink`}>
            Google Maps <ArrowUpRight className="size-4 shrink-0" aria-hidden />
          </a>
          {haus.website && (
            <a href={haus.website} target="_blank" rel="noopener noreferrer" className={`${KNOPF} border border-ink/15 text-ink hover:bg-sand`}>
              Website des Hauses <ArrowUpRight className="size-4 shrink-0 text-accent" aria-hidden />
            </a>
          )}
        </div>
      </header>

      {haus.fakten.length > 0 && (
        <ul aria-label="Kurzfakten" className="grid overflow-hidden rounded-2xl bg-white sm:grid-cols-2 lg:grid-cols-4">
          {haus.fakten.map(({ icon, titel, text }, index) => (
            // Trennlinien rechts und unten; am Kartenrand schneidet overflow-hidden sie ab.
            <li key={index} className={`${ZEILE} -mb-px -mr-px border-b border-r border-ink/[0.07] lg:items-start lg:p-5`}>
              <Kachel icon={icon} />
              <div className="min-w-0">
                {titel && <h2 className={ZEILENTITEL}>{titel}</h2>}
                {text && <p className="mt-0.5 text-sm leading-snug text-muted">{text}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {(einleitung || haus.infos.length > 0 || haus.hinweis) && (
        <section aria-labelledby={infosTitel ? "infos-titel" : undefined}>
          {infosTitel && <h2 id="infos-titel" className="camp-display mb-3 px-1 text-2xl text-ink">{infosTitel}</h2>}
          <div className={cn("divide-y divide-ink/[0.07] overflow-hidden rounded-2xl bg-white", grundbild && "lg:relative lg:min-h-[30rem] lg:pl-[50%]")}>
            {grundbild && <Themenbild src={grundbild} className="hidden border-0 lg:block" />}
            {einleitung && (
              <div className="richtext px-3 py-4 leading-relaxed text-ink/85 min-[381px]:px-4" dangerouslySetInnerHTML={{ __html: einleitung }} />
            )}
            {haus.infos.map((info, index) => {
              const { icon, titel, text } = info;
              const kopf = <><Kachel icon={icon} /><span className={`${ZEILENTITEL} min-w-0 flex-1`}>{titel || text}</span></>;
              const bild = bildVon(info);
              if (!titel || !text) return <p key={index} className={ZEILE}>{kopf}</p>;
              return (
                <details key={index} name="lagerhaus" open={index === ersteInfo} className="group">
                  <summary className={`${ZEILE} cursor-pointer list-none transition hover:bg-accent/5 active:bg-sand focus-visible:outline-offset-[-3px] [&::-webkit-details-marker]:hidden`}>
                    {kopf}
                    <Plus className="size-5 shrink-0 text-muted transition-transform group-open:rotate-45" aria-hidden />
                  </summary>
                  <div className="space-y-4 px-3 pb-4 min-[381px]:px-4">
                    <p className="leading-relaxed text-ink/85">{text}</p>
                    {bild && <Themenbild src={bild} className="aspect-[3/2] w-full sm:aspect-[16/9] lg:aspect-auto" />}
                  </div>
                </details>
              );
            })}
          </div>
          {haus.hinweis && <p className="mt-2 px-1 text-xs text-muted">{haus.hinweis}</p>}
        </section>
      )}
    </div>
  );
}
