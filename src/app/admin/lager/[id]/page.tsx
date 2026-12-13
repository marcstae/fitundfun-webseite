import { lagerBearbeiten } from "@/features/lager/queries";
import { LagerEditor } from "@/components/admin/lager-editor";

export default async function AdminLagerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <LagerEditor key={id} initial={await lagerBearbeiten(id)} />;
}
