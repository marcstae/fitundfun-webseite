export class CockpitFehler extends Error {
  constructor(readonly status: number, readonly response: { message?: string; data?: unknown }) {
    super(response.message || "Cockpit-Anfrage fehlgeschlagen");
  }
}

export async function cockpit<T = void>(pfad: string, method: string, daten?: unknown): Promise<T> {
  const dateien = daten instanceof FormData;
  const res = await fetch("/api/cockpit/" + pfad, {
    method,
    headers: { "X-Cockpit": "1", ...(!dateien && daten ? { "Content-Type": "application/json" } : {}) },
    body: dateien ? daten : JSON.stringify(daten),
    cache: "no-store",
  });
  if (!res.ok) throw new CockpitFehler(res.status, await res.json().catch(() => ({})));
  return res.status === 204 ? undefined as T : res.json();
}

/** Formulare laden ganze Datensätze. Beim Speichern bleiben unberührte Felder anderer Tabs unberührt. */
export function geaendert<T extends object>(vorher: T | null, neu: Partial<T>): Partial<T> {
  if (!vorher) return neu;
  return Object.fromEntries(Object.entries(neu).filter(([key, value]) =>
    JSON.stringify(value) !== JSON.stringify(vorher[key as keyof T])
  )) as Partial<T>;
}

export function speichern<T = void>(bereich: string, id: string | undefined, daten: unknown) {
  return id ? cockpit<T>(bereich + "/" + id, "PATCH", daten) : cockpit<T>(bereich, "POST", daten);
}
