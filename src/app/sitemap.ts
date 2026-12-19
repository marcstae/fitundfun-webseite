import type { MetadataRoute } from "next";
import { getLager } from "@/features/lager/oeffentlich";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const lager = await getLager();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/lager`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/lagerhaus`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/kontakt`, changeFrequency: "yearly", priority: 0.5 },
  ];
  for (const { jahr } of lager) {
    entries.push({ url: `${base}/lager/${jahr}`, changeFrequency: "yearly", priority: 0.7 });
  }
  return entries;
}
