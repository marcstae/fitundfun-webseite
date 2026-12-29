import type { Metadata } from "next";
import { planungLaden } from "@/features/planung/queries";

/** Browser-Tab mit Jahr, damit sich zwei offene Lager unterscheiden: «Anmeldungen 2028». */
export const lagerTitel = (titel: string) => async ({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> => {
  const daten = await planungLaden((await params).id);
  return { title: daten ? `${titel} ${daten.lager.jahr}` : titel };
};
