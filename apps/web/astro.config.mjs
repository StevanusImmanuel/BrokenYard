import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  vite: {
    plugins: [tailwindcss()],
    // The security headers only allow scripts and styles from files, so nothing gets inlined.
    build: { assetsInlineLimit: 0 },
  },
  build: { inlineStylesheets: "never" },
});
