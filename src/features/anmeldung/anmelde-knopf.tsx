import Link from "next/link";
import { formatTag } from "@/lib/datum";

export function AnmeldeKnopf({ jahr, bis }: { jahr: number; bis: string }) {
  return (
    <Link href={`/lager/${jahr}/anmeldung`} className="group flex items-center gap-3.5 rounded-xl text-sm text-muted outline-offset-4 sm:w-fit sm:text-base">
      <span className="inline-flex min-h-12 grow items-center justify-center rounded-xl bg-accent px-6 text-base font-bold text-white transition group-hover:bg-ink group-active:bg-ink">Anmelden</span>{" "}
      <span className="text-balance">bis {formatTag(bis)}</span>
    </Link>
  );
}
