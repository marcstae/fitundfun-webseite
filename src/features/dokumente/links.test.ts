import { test } from "node:test";
import assert from "node:assert/strict";
import { contentDisposition, documentHref } from "./links.ts";

test("documentHref: lesbarer, dauerhafter Link unabhängig vom PB-Dateinamen", () => {
  assert.equal(
    documentHref({ sensibel: true, id: "abc123", name: "Zimmerplan 2027 (R2) – Änderung", datei: "zimmer_x1y2.pdf" }),
    "/api/download/dokumente_intern/abc123/Zimmerplan-2027-R2-Anderung.pdf"
  );
  assert.equal(
    documentHref({ sensibel: false, id: "def456", name: "„“", datei: "anmeldung.DOCX" }),
    "/api/download/dokumente/def456/dokument.docx"
  );
});

test("contentDisposition: Gedankenstrich, Umlaute und Anführungszeichen sind gültige Header", () => {
  const header = contentDisposition("Teilnehmerliste – Ä „2027“.pdf");
  assert.doesNotThrow(() => new Headers({ "Content-Disposition": header }));
  assert.equal(
    header,
    "inline; filename=\"Teilnehmerliste _ A _2027_.pdf\"; filename*=UTF-8''Teilnehmerliste%20%E2%80%93%20%C3%84%20%E2%80%9E2027%E2%80%9C.pdf"
  );
});

test("contentDisposition: Word wird heruntergeladen, PDF bleibt Ansicht", () => {
  assert.match(contentDisposition("Packliste.docx"), /^attachment; /);
  assert.match(contentDisposition("Packliste.PDF"), /^inline; /);
});
