import Link from "next/link";
import { ArrowRight, ClipboardList } from "lucide-react";
import { formatTag } from "@/lib/datum";

export function AnmeldeKnopf({ jahr, bis }: { jahr: number; bis: string }) {
  return (
    <Link href={`/lager/${jahr}/anmeldung`} className="flex min-h-20 w-full items-center gap-4 rounded-2xl bg-accent px-5 py-4 text-white transition hover:bg-ink lg:col-span-full">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15"><ClipboardList className="size-5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold leading-tight">Anmelden</span>
        <span className="block text-sm text-white/85">bis {formatTag(bis)}</span>
      </span>
      <ArrowRight className="size-5 shrink-0" aria-hidden />
    </Link>
  );
}
