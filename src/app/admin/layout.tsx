import type { Metadata } from "next";
import { AdminShell } from "./admin-shell";
import { requireEditor } from "@/features/auth/admin-auth";
import { lagerMitPlanung } from "@/features/planung/queries";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const editor = await requireEditor();
  const lager = (await lagerMitPlanung()).map((e) => e.lager).filter((l) => l.status !== "archiviert").map(({ id, jahr, status }) => ({ id, jahr, status }));
  return <AdminShell {...editor} lager={lager}>{children}</AdminShell>;
}
