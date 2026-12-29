/** Leiste am unteren Rand für den Entscheid zu einem Eintrag. Links, wohin die Mail geht, rechts die Knöpfe. */
export const Entscheidleiste = ({ hinweis, children }: { hinweis?: React.ReactNode; children: React.ReactNode }) => (
  <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-ink/10 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(14,28,48,0.10)] sm:bottom-4 sm:mx-0 sm:rounded-2xl sm:border sm:px-5">
    <div className="flex flex-wrap items-center gap-2">
      {hinweis ? <p className="w-full wrap-anywhere text-sm text-muted sm:w-auto sm:flex-1">{hinweis}</p> : <span className="hidden flex-1 sm:block" />}
      {children}
    </div>
  </div>
);
/** Knöpfe darin: auf dem Handy so breit wie möglich, der wichtigste über die ganze Breite. */
export const LEISTE_KNOPF = "flex-1 bg-white px-3 sm:flex-none sm:px-5", LEISTE_HAUPTKNOPF = "w-full sm:w-auto sm:px-8";
