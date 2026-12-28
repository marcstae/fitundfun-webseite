"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { speichern } from "@/lib/cockpit";
import type { SeiteRecord } from "@/lib/pb-types";

/** Seite speichern (beim ersten Mal anlegen) und die Website neu aufbauen. */
export async function seiteSpeichern(
  seite: SeiteRecord | null,
  slug: string,
  data: Partial<Pick<SeiteRecord, "titel" | "inhalt">> & { daten?: object; bilder?: { neu: File[]; weg: string[] } }
) {
  const form = new FormData();
  if (seite) form.set("vorher", JSON.stringify(seite));
  else form.set("slug", slug);
  if (data.titel !== undefined) form.set("titel", data.titel);
  if (data.inhalt !== undefined) form.set("inhalt", data.inhalt);
  if (data.daten && Object.keys(data.daten).length) form.set("daten", JSON.stringify(data.daten));
  for (const datei of data.bilder?.neu ?? []) form.append(seite ? "bilder+" : "bilder", datei);
  for (const name of data.bilder?.weg ?? []) form.append("bilder-", name);
  return speichern<SeiteRecord>("seiten", seite?.id, form);
}

export function Block({ titel, text, children }: { titel: string; text: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      <p className="mt-1 text-sm font-semibold leading-relaxed text-muted">{text}</p>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

export function Feld({
  id,
  label,
  hinweis,
  type = "text",
  value,
  onChange,
}: {
  id: string;
  label: string;
  hinweis?: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hinweis ? `${id}-hinweis` : undefined} />
      {hinweis ? <p id={`${id}-hinweis`} className="text-xs text-muted">{hinweis}</p> : null}
    </div>
  );
}
