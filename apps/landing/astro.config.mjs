import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

// SITE_URL (p. ej. https://encorto.mx) activa canonical, og:url absolutos y sitemap.
const site = process.env.SITE_URL || undefined;

export default defineConfig({
  site,
  integrations: site ? [sitemap()] : [],
  build: { inlineStylesheets: "auto" },
  server: { host: "127.0.0.1", port: 4173 },
  preview: { host: "127.0.0.1", port: 4173 },
});
