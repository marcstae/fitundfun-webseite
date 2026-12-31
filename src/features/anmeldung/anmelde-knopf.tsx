import Link from "next/link";
import { formatTag } from "@/lib/datum";

export function AnmeldeKnopf({ jahr, bis }: { jahr: number; bis: string }) {
  return (
    <Link href={`/lager/${jahr}/anmeldung`} className="flex min-h-13 flex-wrap items-center justify-center gap-x-2.5 rounded-xl bg-accent px-6 py-2.5 text-white outline-offset-4 transition hover:bg-ink active:bg-ink sm:w-fit">
      <span className="font-bold">Anmelden</span>{" "}
      <span className="text-sm">bis {formatTag(bis)}</span>
    </Link>
  );
}
