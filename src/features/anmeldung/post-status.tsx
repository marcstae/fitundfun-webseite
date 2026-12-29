"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { alsAngekommen, nochmalsSenden } from "./actions";
import type { Postzeile } from "./queries";

const STATUS = {
  wartend: ["wartet", "bg-amber-100 text-amber-900"], sendet: ["wird verschickt", "bg-amber-100 text-amber-900"], gesendet: ["verschickt", "bg-emerald-100 text-emerald-800"],
  fehler: ["nicht verschickt", "bg-red-100 text-red-800"], unklar: ["unklar", "bg-red-100 text-red-800"],
} as const;

const KNOPF = "inline-flex min-h-10 items-center text-sm font-bold text-accent disabled:opacity-50";

/** Seite auffrischen, solange Mails unterwegs sind, höchstens zwei Minuten. Wartet etwas länger, hilft Neuladen. */
export function Nachladen({ aktiv }: { aktiv: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!aktiv) return;
    let n = 0;
    const uhr = setInterval(() => { if (++n > 40) clearInterval(uhr); else router.refresh(); }, 3000);
    return () => clearInterval(uhr);
  }, [aktiv, router]);
  return null;
}

/** Mails zu einem Eintrag. Fehlgeschlagene lassen sich nochmals senden, auch an eine berichtigte Adresse, Unklares auch abhaken. */
export function PostStatus({ post }: { post: Postzeile[] }) {
  const [laeuft, start] = useTransition();
  if (!post.length) return null;
  return (
    <>
    <Nachladen aktiv={post.some((m) => m.status === "wartend" || m.status === "sendet")} />
    <ul className="divide-y divide-ink/[0.07]">
      {post.map((m) => (
        <li key={m.id} className="py-3 first:pt-0 last:pb-0">
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0 wrap-anywhere text-sm font-semibold text-ink">{m.an}</span>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS[m.status][1]}`}>{STATUS[m.status][0]}</span>
          </div>
          <p className="mt-0.5 text-sm text-muted">{m.betreff}</p>
          {m.fehler && m.status !== "gesendet" ? <p className="mt-0.5 wrap-anywhere text-sm text-red-800">{m.fehler}</p> : null}
          {m.status === "fehler" || m.status === "unklar" ? (
            <div className="mt-1 flex flex-wrap gap-x-5">
            {m.status === "unklar" ? <button type="button" disabled={laeuft} className={KNOPF} onClick={() => {
              if (!window.confirm("Ist die Mail wirklich angekommen? Danach lässt sie sich nicht mehr nochmals senden.")) return;
              start(async () => { if ((await alsAngekommen(m.id)).ok) toast.success("Erledigt"); else toast.error("Das hat nicht geklappt. Bitte die Seite neu laden."); });
            }}>Ist angekommen</button> : null}
            <button type="button" disabled={laeuft} className={KNOPF}
              onClick={() => {
                const an = window.prompt(m.status === "unklar" ? "Diese Mail kam vielleicht schon an. Trotzdem nochmals senden an:" : "Nochmals senden an:", m.an);
                if (!an) return;
                start(async () => { if ((await nochmalsSenden(m.id, an.trim())).ok) toast.success("Wird nochmals verschickt"); else toast.error("Das hat nicht geklappt. Bitte die Adresse prüfen oder die Seite neu laden."); });
              }}>
              Nochmals senden
            </button>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
    </>
  );
}
