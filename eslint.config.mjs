import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Welcher Fachbereich darf welche anderen verwenden? Nur in diese Richtung, damit keine Kreise entstehen.
const FACHBEREICHE = {
  auth: [],
  backups: ["auth"],
  statistik: ["auth"],
  familie: ["auth", "statistik"],
  dokumente: ["auth", "familie", "statistik"],
  inhalte: ["auth"],
  lager: ["auth", "familie", "dokumente", "inhalte"],
  post: ["auth"],
  planung: ["auth"],
  anmeldung: ["auth", "familie", "post", "planung"],
  rechnung: ["auth", "post", "planung", "anmeldung"],
  rundmail: ["auth", "dokumente", "post", "planung", "anmeldung"],
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/lib/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{
          group: ["**/app/**", "**/features/**"],
          message: "Gemeinsamer Code darf keine Routen oder Fachbereiche importieren.",
        }],
      }],
    },
  },
  {
    // Auffangregel für Fachbereiche, die oben noch fehlen: erst eintragen, dann andere verwenden.
    files: ["src/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["**/app/**", "@/features/**"], message: "Neuen Fachbereich zuerst in eslint.config.mjs eintragen." }],
      }],
    },
  },
  ...Object.entries(FACHBEREICHE).map(([bereich, erlaubt]) => ({
    files: [`src/features/${bereich}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          { group: ["**/app/**"], message: "Fachbereiche importieren keine Routen." },
          {
            group: Object.keys(FACHBEREICHE).filter((b) => b !== bereich && !erlaubt.includes(b))
              .flatMap((b) => [`@/features/${b}/**`, `../${b}/**`, `../../${b}/**`]),
            message: `«${bereich}» darf ${erlaubt.length ? `nur ${erlaubt.join(", ")}` : "keinen anderen Fachbereich"} verwenden (eslint.config.mjs).`,
          },
        ],
      }],
    },
  })),
  {
    files: ["src/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-restricted-imports": ["error", {
        patterns: [{
          group: ["pocketbase", "**/lib/pb", "**/lib/pb.ts"],
          message: "PocketBase über die Abfragen und Aktionen des Fachbereichs aufrufen.",
        }],
      }],
    },
  },
  {
    rules: {
      "@next/next/no-img-element": "off",
      // ponytail: neue react-hooks-v7-Regel; unsere Effect-Muster (Mount-Guard,
      // Auth-Store-Sync, Pathname-Close) sind etabliert — Refactoring riskiert mehr als es spart.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", ".pb-local/**", ".test/**", "pb/pb_migrations/**", "pb/pb_hooks/**"]),
]);

export default eslintConfig;
