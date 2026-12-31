import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { readDebrief, readHints } from "../src/case-content";

const file = (name: string) => readFileSync(new URL(`../../../cases/01-shop-down-after-update/content/en/${name}`, import.meta.url), "utf8");

test.each([["Unix", (s: string) => s], ["Windows", (s: string) => s.replaceAll(/\r?\n/g, "\r\n")]])("reads a debrief with %s line endings", (_, change) => {
  const debrief = readDebrief(change(file("debrief.md")));
  expect(debrief.lesson).toBe("Inside a container, localhost means that container.");
  expect(debrief.what).toMatch(/^The shop was looking .* it connects\.$/);
  expect(debrief.diff).toEqual([" environment:", "-  DB_HOST: localhost", "+  DB_HOST: db"]);
  expect(debrief.next).toMatch(/^Run a quick smoke test/);
  expect(readHints(change(file("hints.md")))).toHaveLength(3);
});

test("a debrief without a lesson is refused", () => {
  expect(() => readDebrief("---\ntitle: x\n---\n## What happened\n\nA\n\n## Next time\n\nB\n")).toThrow("needs a lesson");
});
