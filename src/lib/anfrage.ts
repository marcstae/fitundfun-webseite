/**
 * Body einer öffentlichen Anfrage als JSON. Zählt beim Lesen mit und bricht bei `hoechstens` Bytes ab: Auf die
 * angegebene Länge ist kein Verlass, sie darf fehlen. `undefined` = zu gross, `null` = kein JSON.
 */
export async function jsonLesen(req: Request, hoechstens: number): Promise<unknown> {
  const teile: Uint8Array[] = [];
  let bytes = 0;
  try {
    for await (const teil of req.body ?? []) {
      bytes += teil.byteLength;
      if (bytes > hoechstens) return undefined;
      teile.push(teil);
    }
    return JSON.parse(Buffer.concat(teile).toString("utf8"));
  } catch {
    return null;
  }
}
