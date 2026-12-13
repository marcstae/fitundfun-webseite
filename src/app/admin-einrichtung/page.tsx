import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sitzungskonto } from "@/lib/admin-auth";
import { pbRequest } from "@/lib/pb";
import { AdminPasswortFormular } from "@/components/admin/account-settings";

export default async function AdminEinrichtungPage() {
  const konto = await sitzungskonto(pbRequest((await cookies()).toString()));
  if (konto?.rolle !== "editor") redirect("/login");
  if (!konto.muss_passwort_aendern) redirect("/admin");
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
