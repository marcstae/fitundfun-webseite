/// <reference path="../pb_data/types.d.ts" />
// Ab 2023 verwenden wir Immich, auch wenn noch kein Album verlinkt ist.
migrate((app) => {
  const fotos = app.findCollectionByNameOrId("archivfotos");
  for (const regel of ["listRule", "viewRule", "createRule", "deleteRule"]) {
    fotos[regel] = fotos[regel].replace("lager.jahr <= 2026", "lager.jahr <= 2022");
  }
  app.save(fotos);
}, () => { throw new Error("Archivfotos nur zusammen mit dem Datenbackup zurücksetzen."); });
