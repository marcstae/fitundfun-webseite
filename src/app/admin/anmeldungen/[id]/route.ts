import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { anmeldungLaden } from "@/features/anmeldung/queries";
import { istEditor, sitzungskonto } from "@/features/auth/sitzung";
import { pbRequest } from "@/lib/pb";
import { lagerPfad } from "@/lib/pfade";

/**
 * Dauerhafter Kurzlink aus den Mails an die Lagerleitung (annehmen.ts): führt zur Anmeldung in ihrem Lager. Eine Route und
 * keine Seite, damit man nach dem Login hier ankommt und nicht in der Übersicht.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{15}$/.test(id)) redirect("/admin");
  if (!istEditor(await sitzungskonto(pbRequest((await cookies()).toString())))) redirect(`/login?redirect=/admin/anmeldungen/${id}`);
  const daten = await anmeldungLaden(id);
  redirect(daten ? lagerPfad(daten.lager.id, "anmeldungen", id) : "/admin");
}
