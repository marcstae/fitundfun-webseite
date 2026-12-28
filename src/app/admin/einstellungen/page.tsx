import { Seitenkopf } from "@/components/edit/seitenkopf";
import { PlanungEditor } from "@/features/planung/planung-editor";
import { planungLaden } from "@/features/planung/queries";

export const metadata = { title: "Einstellungen" };

export default async function EinstellungenPage({ searchParams }: { searchParams: Promise<{ lager?: string }> }) {
  const { lager, planung, vorlage, auswahl } = await planungLaden((await searchParams).lager);
  if (!lager) return <Seitenkopf titel="Einstellungen" pfad="/admin/einstellungen" />;
  return (
    <div>
      <Seitenkopf titel="Einstellungen" pfad="/admin/einstellungen" auswahl={auswahl} aktiv={lager.id} />
      <PlanungEditor key={lager.id} lagerId={lager.id} planung={planung} vorlage={vorlage} />
    </div>
  );
}
