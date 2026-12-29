const pbUrl = process.env.NEXT_PUBLIC_PB_URL || "http://localhost:8090";

const csp = [
  "default-src 'self'",
  `img-src 'self' data: blob: ${pbUrl}`,
  `media-src 'self' blob: ${pbUrl}`,
  "font-src 'self' https://fonts.gstatic.com data:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  // 'unsafe-eval' nur für die Entwicklung (Next.js-Doku «Content Security Policy»).
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "frame-src https://www.youtube-nocookie.com",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Lesen eigene Dateien (Schriftmasse), die beim Bündeln verloren gingen.
  serverExternalPackages: ["pdfkit", "swissqrbill"],
  // Testseiten (*.e2e.tsx) nur im Browser-Test von CI, nie im normalen Build.
  ...(process.env.E2E === "1" ? { pageExtensions: ["e2e.tsx", "tsx", "ts", "jsx", "js"] } : {}),
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
      // Wer ein Bild ersetzt, gibt ihm einen neuen Namen: Browser und Cloudflare behalten das alte eine Woche.
      { source: "/lagerhaus/:bild+", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
    ];
  },
};

export default nextConfig;
