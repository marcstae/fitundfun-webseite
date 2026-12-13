"use client";

import * as React from "react";

/** Öffnet die Zeile zum Anker (#e-…) im Verlauf, auch bei Klick auf eine Marke im Zeitstrahl, und scrollt hin. */
export function AnkerOeffnen() {
  React.useEffect(() => {
    const oeffnen = () => {
      const ziel = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
      // Anker eines Ereignisses liegt in seiner Zeile (li) neben dem aufklappbaren Teil.
      const zeile = ziel?.closest("li");
      const details = zeile?.querySelector("details");
      if (!details) return;
      details.open = true;
      zeile!.scrollIntoView({ block: "center" });
    };
    oeffnen();
    window.addEventListener("hashchange", oeffnen);
    return () => window.removeEventListener("hashchange", oeffnen);
  }, []);
  return null;
}
