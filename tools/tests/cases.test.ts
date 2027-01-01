// Every published case has to be broken when you get it, fixable, and hard to fake. Needs Docker and port 8080.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { caseFile, completionCode } from "contract";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { parse } from "yaml";
import { download, leftovers, repo, SESSION, type Laptop } from "./laptop.ts";

const cases = readdirSync(join(repo, "cases"))
  .filter((name) => /^\d/.test(name))
  .map((folder) => ({ folder, ...caseFile.parse(parse(readFileSync(join(repo, "cases", folder, "case.yaml"), "utf8"))) }))
  .filter((one) => one.published);
const variants = (folder: string, kind: "solutions" | "shortcuts") => {
  const home = join(repo, "cases", folder, kind);
  return existsSync(home) ? readdirSync(home).map((name) => ({ name, path: join(home, name) })) : [];
};
const ANY_CODE = /K\d{2}-[\dA-F]{4}-[\dA-F]{4}/;

describe.each(cases)("case $folder", ({ id, folder, salt }) => {
  let laptop: Laptop;
  const backToBroken = () => expect(laptop.yard("reset", { input: "y\n" })).toMatchObject({ status: 0, output: expect.stringContaining("broken again") });

  beforeAll(async () => {
    laptop = await download(folder);
    const started = laptop.yard(`start --session ${SESSION}`);
    expect(started, started.output).toMatchObject({ status: 0 });
  });
  afterAll(() => void laptop?.yard("clean"));

  test("is broken to begin with, and keeps the code to itself", () => {
    const { status, output } = laptop.yard("check");
    expect(status, output).toBe(1);
    expect(output).toContain("✘");
    expect(output).not.toMatch(ANY_CODE);
  });

  test.each(variants(folder, "solutions"))("$name fixes it", async ({ path }) => {
    backToBroken();
    laptop.apply(path);
    const { status, output } = laptop.yard("check");
    expect(status, output).toBe(0);
    expect(output.trim().split("\n").at(-1)).toBe(await completionCode(SESSION, id, salt));
  });

  test.each(variants(folder, "shortcuts"))("$name doesn't count", ({ path }) => {
    backToBroken();
    laptop.apply(path);
    const { status, output } = laptop.yard("check");
    expect(status, output).toBe(1);
    expect(output).not.toMatch(ANY_CODE);
  });

  test("starting it again keeps your fix, and reset breaks it again", () => {
    backToBroken();
    laptop.apply(variants(folder, "solutions")[0]!.path);
    expect(laptop.yard("start").status).toBe(0);
    expect(laptop.yard("check").status).toBe(0);
    backToBroken();
    expect(laptop.yard("check").status).toBe(1);
  });

  test("clean leaves nothing of it behind", () => {
    expect(laptop.yard("clean")).toMatchObject({ status: 0 });
    expect(leftovers(id)).toBe("");
  });
});
