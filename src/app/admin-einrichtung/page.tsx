import { pruefeEinrichtung } from "@/features/auth/admin-auth";
import { AdminPasswortFormular } from "@/features/auth/account-settings";

export default async function AdminEinrichtungPage() {
  await pruefeEinrichtung();
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <div className="rounded-[1.75rem] border border-ink/10 bg-white p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Lagerleitung</p>
        <h1 className="camp-display mt-3 text-3xl leading-none text-ink">Passwort ändern</h1>
        <p className="mt-4 text-sm font-semibold leading-relaxed text-muted">
          Vor der ersten Nutzung muss das Startpasswort geändert werden. Danach gilt nur noch das neue Passwort.
        </p>
        <AdminPasswortFormular startpasswort />
      </div>
    </div>
  );
}
