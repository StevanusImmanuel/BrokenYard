import { defineConfig } from "vitest/config";

// One file at a time: every case uses port 8080. Downloading images the first time can take minutes.
export default defineConfig({ test: { fileParallelism: false, testTimeout: 600_000, hookTimeout: 600_000 } });
