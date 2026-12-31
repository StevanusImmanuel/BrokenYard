import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    {
      // Wrangler reads case files as text. This does the same for the tests.
      name: "case-files",
      transform: (code, id) => (/\.(yaml|md)$/.test(id) ? `export default ${JSON.stringify(code)}` : undefined),
    },
  ],
});
