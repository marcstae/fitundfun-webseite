import { redirect } from "next/navigation";
import { getAktuellesLager } from "@/features/lager/oeffentlich";

export const dynamic = "force-dynamic";

export default async function DokumenteRedirect({ searchParams }: {
  searchParams: Promise<{ alt?: string | string[] }>;
}) {
  const lager = await getAktuellesLager();
  const query = (await searchParams).alt !== undefined ? "?alt=1" : "";
  redirect(lager ? `/lager/${lager.jahr}${query}#dokumente` : `/lager${query}`);
}
