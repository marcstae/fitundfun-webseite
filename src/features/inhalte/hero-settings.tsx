"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BILDFORMATE, Dropzone, useDateiUrl } from "@/components/edit/dropzone";
import { DirtySaveBar, useFormular, useSaveAction } from "@/components/edit/save-dialog";
import { publicFileUrl } from "@/lib/url";
import { speichern } from "@/lib/cockpit";
import type { EinstellungenRecord } from "@/lib/pb-types";

const HERO_TITEL = "fit&fun Lager Brigels";

export function HeroSettings({ initial }: { initial: EinstellungenRecord | null }) {
  const [record, setRecord] = React.useState(initial);
  const [video, setVideo] = React.useState<File | null>(null);
  const [poster, setPoster] = React.useState<File | null>(null);
  const [removeVideo, setRemoveVideo] = React.useState(false);
  const [removePoster, setRemovePoster] = React.useState(false);
  // Dateien gehören nicht in den Schnappschuss (JSON), sie zählen über den zweiten Parameter.
  const { wert: title, setWert: setTitle, dirty, nachSpeichern } = useFormular(
    initial?.hero_titel || HERO_TITEL,
    !!video || !!poster || removeVideo || removePoster
  );
  const { saving, run } = useSaveAction();
  // Vorschau: neu gewählte Datei, sonst die gespeicherte, sonst die mitgelieferten Standardmedien.
  const neuesVideo = useDateiUrl(video);
  const neuesPoster = useDateiUrl(poster);
  const eigen = (feld: "hero_video" | "hero_poster", entfernen: boolean) =>
    record?.[feld] && !entfernen ? publicFileUrl("einstellungen", record.id, record[feld]) : "";
  const videoVorschau = neuesVideo || eigen("hero_video", removeVideo) || "/hero.mp4";
  const posterVorschau = neuesPoster || eigen("hero_poster", removePoster) || "/hero-poster.jpg";

  const save = async () => {
    if (!title.trim()) {
      toast.error("Bitte einen Titel eingeben.");
      return;
    }
    const abgeschickt = title;
    await run(async () => {
      const form = new FormData();
      form.set("vorher", JSON.stringify(record ?? {}));
      if (title.trim() !== (record?.hero_titel || HERO_TITEL)) form.set("hero_titel", title.trim());
      if (video) form.set("hero_video", video);
      if (poster) form.set("hero_poster", poster);
      if (removeVideo && record?.hero_video) form.append("hero_video-", record.hero_video);
      if (removePoster && record?.hero_poster) form.append("hero_poster-", record.hero_poster);

      const saved = await speichern<EinstellungenRecord>("einstellungen", record?.id, form);
      setRecord(saved);
      nachSpeichern(abgeschickt, saved.hero_titel || HERO_TITEL);
      setVideo(null);
      setPoster(null);
      setRemoveVideo(false);
      setRemovePoster(false);
    });
  };

  return (
    <section className="rounded-[1.75rem] border border-ink/10 bg-white p-6 sm:p-8">
      <h2 className="font-display text-2xl text-ink">Startbereich</h2>
      <p className="mt-2 text-sm font-semibold leading-relaxed text-muted">
        Titel, Hintergrundvideo und Vorschaubild des grossen Startbereichs.
      </p>
      <div className="mt-6 space-y-6">
        <div className="space-y-2">
          <Label htmlFor="hero-title">Titel auf der Startseite</Label>
          <Input id="hero-title" value={title} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <fieldset disabled={saving} className="grid min-w-0 gap-6 lg:grid-cols-2">
          <MediaField
            label="Hintergrundvideo"
            current={removeVideo ? "" : video?.name || record?.hero_video}
            removeLabel="Eigenes Video entfernen"
            onRemove={() => { setVideo(null); setRemoveVideo(true); }}
          >
            <Dropzone
              accept="video/mp4,video/webm"
              formats="ein MP4- oder WebM-Video"
              maxSizeMB={60}
              currentName={(removeVideo ? null : video?.name || record?.hero_video) || "Standardvideo"}
              preview={videoVorschau}
              video
              label="Video wählen"
              hint="MP4 oder WebM bis 60 MB hierher ziehen oder"
              onFile={(file) => { setVideo(file); setRemoveVideo(false); }}
            />
          </MediaField>
          <MediaField
            label="Vorschaubild"
            current={removePoster ? "" : poster?.name || record?.hero_poster}
            removeLabel="Eigenes Bild entfernen"
            onRemove={() => { setPoster(null); setRemovePoster(true); }}
          >
            <Dropzone
              accept={BILDFORMATE}
              formats="ein Bild (JPG, PNG oder WebP)"
              maxSizeMB={5}
              currentName={(removePoster ? null : poster?.name || record?.hero_poster) || "Standardbild"}
              preview={posterVorschau}
              label="Bild wählen"
              hint="JPG, PNG oder WebP hierher ziehen oder"
              onFile={(file) => { setPoster(file); setRemovePoster(false); }}
            />
          </MediaField>
        </fieldset>
        <p className="text-xs font-semibold text-muted">
          Ohne eigenes Video oder Bild werden die mitgelieferten Standardmedien verwendet.
        </p>
      </div>
      <DirtySaveBar dirty={dirty} saving={saving} onSave={save} label="Startseite nicht gespeichert" />
    </section>
  );
}

export function MediaField({
  label,
  current,
  removeLabel,
  onRemove,
  children,
}: {
  label: string;
  current?: string | null;
  removeLabel: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-3">
        <Label>{label}</Label>
        {current ? (
          <button type="button" onClick={onRemove} className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:underline">
            <Trash2 className="size-3.5" /> {removeLabel}
          </button>
        ) : null}
      </div>
      {children}
    </div>
  );
}
