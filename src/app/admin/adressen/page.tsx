import { Adressbuch } from "@/features/rundmail/adressbuch";
import { adressenListe, neueAusAnmeldungen } from "@/features/rundmail/queries";

export const metadata = { title: "Adressbuch" };

export default async function AdressenPage() {
  const adressen = await adressenListe();
  const neue = await neueAusAnmeldungen(adressen);
  return (
    <div>
      <h1 className="camp-display text-4xl text-ink sm:text-5xl">Adressbuch</h1>
      <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-muted">Gilt für alle Lager. Wer hier aktiv ist, bekommt Einladungen und Erinnerungen.</p>
      <Adressbuch adressen={adressen} neue={neue} />
    </div>
  );
}
