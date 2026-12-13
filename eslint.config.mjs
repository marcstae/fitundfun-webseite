import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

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
    files: ["src/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["**/app/**"] }],
    },
  },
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
