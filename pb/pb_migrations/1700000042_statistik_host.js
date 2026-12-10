/// <reference path="../pb_data/types.d.ts" />
// Statistik: über welche Adresse ein Ereignis kam (E-18). «fitund.fun» oder die alte «fitundfun.marcstaeuble.ch»
// (Cloudflare leitet sie mit ?alt=1 weiter, siehe docs/betrieb.md). Mit dem Pfad ergibt das die ganze URL.
// Dazu ein Index auf dem Dokument: «Wer hat es geladen» bleibt auch mit 5 Saisons schnell.
migrate(
  (app) => {
    const statistik = app.findCollectionByNameOrId("statistik");
    if (!statistik.fields.getByName("host")) {
      statistik.fields.add(new Field({ name: "host", type: "text", max: 100, pattern: "^[a-z0-9.:-]+$" }));
    }
    statistik.addIndex("idx_statistik_dokument", false, "dokument", "");
    app.save(statistik);
  },
  (app) => {
    const statistik = app.findCollectionByNameOrId("statistik");
    statistik.fields.removeByName("host");
    statistik.removeIndex("idx_statistik_dokument");
    app.save(statistik);
  }
);
