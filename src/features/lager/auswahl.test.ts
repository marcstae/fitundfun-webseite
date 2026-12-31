import { test } from "node:test";
import assert from "node:assert/strict";
import { pickNeustesFotoalbum } from "./auswahl.ts";
import type { FotoalbumRecord, LagerRecord } from "../../lib/pb-types.ts";

test("pickNeustesFotoalbum: neuestes Lager mit vorhandenem Link", () => {
  const album2024 = { id: "album-2024", lager: "lager-2024", url: "" } satisfies FotoalbumRecord;
  const album2025 = { id: "album-2025", lager: "lager-2025", url: "" } satisfies FotoalbumRecord;
  const lager = [
    { id: "lager-2026", jahr: 2026 },
    { id: "lager-2025", jahr: 2025 },
    { id: "lager-2024", jahr: 2024 },
  ] as LagerRecord[];

  assert.deepEqual(
    pickNeustesFotoalbum([album2024, album2025], lager),
    { fotoalbum: album2025, jahr: 2025 }
  );
});
