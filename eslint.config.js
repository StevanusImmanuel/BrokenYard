import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/", "**/.wrangler/", "**/.astro/", "**/test-results/", "**/playwright-report/"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs.recommended,
  // TypeScript already catches unknown names, and it knows about types.
  { files: ["**/*.{ts,tsx,astro}"], rules: { "no-undef": "off" } },
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
);
