export function Kasten({ titel, text, children, ansicht = "uebersicht" }: {
  titel: string;
  text?: string;
  children: React.ReactNode;
  ansicht?: "uebersicht" | "hinweise" | "besucher" | "person";
}) {
  const abstand = ansicht === "hinweise" ? "" : "mt-5";
  const stil = ansicht === "uebersicht" ? "font-semibold leading-relaxed" : ansicht === "hinweise" ? "leading-relaxed" : "";
  return (
    <section className={`${abstand} rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6`}>
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      {text ? <p className={`mt-1 text-sm text-muted ${stil}`}>{text}</p> : null}
      <div className={ansicht === "person" ? "mt-4" : "mt-5"}>{children}</div>
    </section>
  );
}

export function StatistikFehler() {
  return (
    <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
      Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
    </p>
  );
}
