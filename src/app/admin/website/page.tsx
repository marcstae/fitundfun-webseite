import { AkzentfarbeSettings } from "@/features/inhalte/akzentfarbe-settings";
import { HeroSettings } from "@/features/inhalte/hero-settings";
import { einstellungenBearbeiten } from "@/features/inhalte/queries";

export default async function AdminWebsitePage() {
  const settings = await einstellungenBearbeiten();

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Darstellung</p>
      <h1 className="camp-display mt-2 text-4xl text-ink sm:text-5xl">Startseite</h1>
      <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-muted">
        Startbereich mit Video und Farbe der ganzen Website. Texte von Kontakt und Lagerhaus haben links je einen eigenen Punkt.
      </p>

      <div className="mt-8 space-y-6">
        <HeroSettings initial={settings} />
        <AkzentfarbeSettings initial={settings} />
      </div>
    </div>
  );
}
