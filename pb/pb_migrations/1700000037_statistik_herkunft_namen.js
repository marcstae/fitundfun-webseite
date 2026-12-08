/// <reference path="../pb_data/types.d.ts" />
// Herkunft in der Statistik mit eindeutigen Namen (src/lib/statistik.ts): «Direkt» statt «Direkt / E-Mail»,
// Mail-Dienste einzeln (Gmail, Outlook …) statt «E-Mail». Bestehende Einträge umbenennen. Die fünf «E-Mail»
// aus dem Umami-Import (created 2026-12-08 09:23:58–09:24:02 UTC) kamen laut Umami alle aus der Gmail-App
// (android-app://com.google.android.gm); spätere «E-Mail» bleiben, der Dienst ist dort nicht bekannt.
migrate(
  (app) => {
    const sql = (q) => app.db().newQuery(q).execute();
    sql("UPDATE statistik SET herkunft = 'Direkt' WHERE herkunft = 'Direkt / E-Mail'");
    sql(
      "UPDATE statistik SET herkunft = 'Gmail' WHERE herkunft = 'E-Mail' " +
        "AND created BETWEEN '2026-12-08 09:23:58' AND '2026-12-08 09:24:02'"
    );
    sql("UPDATE statistik SET herkunft = 'E-Mail' WHERE herkunft = 'E-Mail (Web)'");
    sql("UPDATE statistik SET herkunft = 'Microsoft Teams' WHERE herkunft = 'teams.public.onecdn.static.microsoft'");
  },
  (app) => {
    const sql = (q) => app.db().newQuery(q).execute();
    sql("UPDATE statistik SET herkunft = 'Direkt / E-Mail' WHERE herkunft = 'Direkt'");
    sql("UPDATE statistik SET herkunft = 'E-Mail' WHERE herkunft IN ('Gmail', 'Outlook', 'Bluewin', 'GMX', 'Web.de', 'iCloud Mail')");
    sql("UPDATE statistik SET herkunft = 'teams.public.onecdn.static.microsoft' WHERE herkunft = 'Microsoft Teams'");
  }
);
