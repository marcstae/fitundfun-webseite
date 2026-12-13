import type { Metadata } from "next";
import { AdminShell } from "./admin-shell";
import { requireEditor } from "@/features/auth/admin-auth";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const editor = await requireEditor();
  return <AdminShell {...editor}>{children}</AdminShell>;
}
