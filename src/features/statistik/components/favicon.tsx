"use client";

import * as React from "react";
import { Globe } from "lucide-react";

/**
 * Favicon einer Herkunft (Icon-Dienst von DuckDuckGo oder eigenes Icon), nur im Cockpit, ohne Referrer.
 * Kein Favicon (404): neutrales Symbol.
 */
export function Favicon({ src }: { src: string }) {
  const [fehlt, setFehlt] = React.useState(false);
  if (fehlt) return <Globe className="size-4 shrink-0 text-muted" aria-hidden />;
  return (
    <img
      src={src}
      alt=""
      width={16}
      height={16}
      referrerPolicy="no-referrer"
      onError={() => setFehlt(true)}
      className="size-4 shrink-0 rounded-sm"
    />
  );
}
