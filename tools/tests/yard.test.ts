// What ./yard says when things aren't as they should be. Needs Docker and port 8080.
import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { completionCode } from "contract";
import { afterAll, beforeAll, expect, test } from "vitest";
import { docker, download, leftovers, pretend, SESSION, type Laptop } from "./laptop.ts";

let laptop: Laptop;
beforeAll(async () => void (laptop = await download("01-shop-down-after-update")));
afterAll(() => void laptop?.yard("clean"));
const compose = () => join(laptop.home, "docker-compose.yml");

test.each(["AB12CD34", "XY98ZW76"])("works out the same code for %s as the website", async (session) => {
  const { output } = laptop.run("bash", { args: ["-c", `. ./yard help >/dev/null; completion_code ${session}`] });
  expect(output.trim()).toBe(await completionCode(session, "01", "corner-shop-01"));
});

test.each([
  ["Docker is off", { docker: 'echo "Cannot connect to the Docker daemon" >&2; exit 1' }, "Open Docker Desktop"],
  ["Docker says no", { docker: 'echo "permission denied while trying to connect" >&2; exit 1' }, "isn't allowed to use Docker"],
  ["Compose is missing", { docker: '[ "$1" = info ]' }, "Compose is missing"],
])("explains what to do when %s", (_, programs, words) => {
  for (const command of ["doctor", `start --session ${SESSION}`, "check", "clean"]) {
    const { status, output } = laptop.yard(command, { env: pretend(programs) });
    expect(status, command).toBe(1);
    expect(output, command).toContain(words);
  }
});

test("curl never gets a path it can't use in Git Bash on Windows", () => {
  const script = readFileSync(join(laptop.home, "yard"), "utf8") + readFileSync(join(laptop.home, ".brokenyard/shop-checks.sh"), "utf8");
  for (const line of script.split("\n").filter((one) => /^[^#]*\bcurl -/.test(one))) expect(line).not.toMatch(/(--output|-o) \S|[^>]\/dev\/null/);
});

test("needs a session code that looks like one", () => {
  expect(laptop.yard("start")).toMatchObject({ status: 1, output: expect.stringContaining("You need a session code") });
  expect(laptop.yard(`start --sesion ${SESSION}`)).toMatchObject({ status: 1, output: expect.stringContaining("./yard start YOURCODE") });
  for (const code of ["AB12", "AB12CD345", "AB12CDI0", "AB12CD3;", "$(id)abc", "--session"]) {
    expect(laptop.yard(`start --session ${code}`), code).toMatchObject({ status: 1, output: expect.stringContaining("doesn't look like a session code") });
  }
  expect(existsSync(join(laptop.home, ".brokenyard/session"))).toBe(false);
});

test("nothing is checked or reset before it's started", () => {
  expect(laptop.yard("check")).toMatchObject({ status: 1, output: expect.stringContaining("isn't running") });
  expect(laptop.yard("reset")).toMatchObject({ status: 1, output: expect.stringContaining("hasn't been started") });
});

test("starts nothing while something else has port 8080", async () => {
  const other = createServer((_, reply) => reply.end("mine"));
  await new Promise<void>((ready) => other.listen(8080, "127.0.0.1", ready));
  // The script runs in the same process here, so this server can't answer. Being there is enough.
  const { status, output } = laptop.yard(`start --session ${SESSION}`);
  other.close();
  other.closeAllConnections();
  expect(status).toBe(1);
  expect(output).toContain("Port 8080 is taken");
  expect(output).toContain("Nothing was started");
  expect(leftovers("01")).toBe("");
});

test("a whole visit: start, mess up, reset, clean, and other containers stay", () => {
  const image = /FROM (\S+)/.exec(readFileSync(join(laptop.home, "shop/Dockerfile"), "utf8"))![1]!;
  docker("run", "--detach", "--rm", "--name", "somebody-elses", image, "sleep", "600");
  try {
    const started = laptop.yard("start ab12cd34");
    expect(started.output).toContain("Open http://localhost:8080");
    expect(started.output).toContain("The products page is the broken one.");
    expect(readFileSync(join(laptop.home, ".brokenyard/session"), "utf8").trim()).toBe(SESSION);
    expect(docker("compose", "--project-name", "brokenyard-01", "logs", "shop")).toBeDefined();
    // Already running is fine, and you don't need the code again.
    expect(laptop.yard("start").status).toBe(0);

    const working = readFileSync(compose(), "utf8");
    writeFileSync(compose(), working.replace("  shop:", " shop:"));
    expect(laptop.yard("check")).toMatchObject({ status: 1, output: expect.stringContaining("can't read docker-compose.yml") });
    expect(laptop.yard("reset", { input: "n\n" })).toMatchObject({ status: 1, output: expect.stringContaining("Nothing changed") });
    expect(readFileSync(compose(), "utf8")).not.toBe(working);
    expect(laptop.yard("reset", { input: "y\n" }).status).toBe(0);
    expect(readFileSync(compose(), "utf8")).toBe(working);

    docker("stop", docker("ps", "--quiet", "--filter", "label=brokenyard.role=database"));
    const { output } = laptop.yard("check");
    expect(output).toContain("✘ The database isn't up");
    expect(output).toContain("0 of 3 passing. Stuck? Hint 1");

    expect(laptop.yard("clean").status).toBe(0);
    expect(leftovers("01")).toBe("");
    expect(existsSync(compose())).toBe(true);
    expect(docker("ps", "--filter", "name=somebody-elses", "--quiet")).not.toBe("");
  } finally {
    docker("rm", "--force", "somebody-elses");
  }
});
