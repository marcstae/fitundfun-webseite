import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Adressbuch } from "@/features/rundmail/adressbuch";
import { adressenListe, neueAusAnmeldungen } from "@/features/rundmail/queries";

export const metadata = { title: "Adressen" };

export default async function AdressenPage() {
  const adressen = await adressenListe();
  const neue = await neueAusAnmeldungen(adressen);
  return (
    <div>
      <Link href="/admin/emails" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="size-4" /> E-Mails</Link>
      <h1 className="camp-display mt-2 text-4xl text-ink sm:text-5xl">Adressen</h1>
      <Adressbuch adressen={adressen} neue={neue} />
    </div>
  );
}
