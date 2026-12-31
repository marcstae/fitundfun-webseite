"use client";

import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Zeigt vorab, welche Version kommt. Nach dem Download gilt sie als geholt. */
export function ExcelKnopf({ lagerId, version, neu }: { lagerId: string; version: number; neu: boolean }) {
  const router = useRouter();
  return (
    <Button asChild variant="outline" className="bg-white">
      <a href={`/api/anmeldung/export?lager=${lagerId}`} onClick={() => setTimeout(() => router.refresh(), 1500)}>
        <Download /> Excel <span className={neu ? "rounded-full bg-accent px-2 py-0.5 text-xs text-white" : "text-xs font-semibold text-muted"}>{neu ? "neu, " : ""}Version {version}</span>
      </a>
    </Button>
  );
}
