import { readdirSync, readFileSync } from "node:fs";
import { caseFile } from "contract";
import { guide } from "contract/case-content";
import { unzipSync } from "fflate";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { caseFiles, zip } from "../case-files.ts";

const repo = new URL("../..", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
const read = (path: string) => readFileSync(`${repo}/${path}`, "utf8");
const published = readdirSync(`${repo}/cases`).filter((name) => /^\d/.test(name) && caseFile.parse(parse(read(`cases/${name}/case.yaml`))).published);

interface Service {
  image?: string;
  ports?: unknown[];
  volumes?: unknown[];
  [key: string]: unknown;
}

describe.each(published)("%s", (folder) => {
  test("the download has what you need, and not the answer", async () => {
    const files = unzipSync(zip(await caseFiles(repo, folder)));
    const names = Object.keys(files);
    const { windowsEndings, withoutCode } = caseFile.parse(parse(read(`cases/${folder}/case.yaml`)));
    expect(names).toEqual(expect.arrayContaining(["yard", "README.txt", "docker-compose.yml", withoutCode ? ".brokenyard/code/server.js" : "shop/server.js", ".brokenyard/case", ".brokenyard/check.sh", ".brokenyard/original/docker-compose.yml"]));
    expect(names.join("\n")).not.toMatch(/solution|shortcut|debrief|hints|node_modules/);
    if (withoutCode) expect(names.join("\n")).not.toMatch(/^(\.brokenyard\/original\/)?shop\//m);
    for (const [name, content] of Object.entries(files)) expect(Buffer.from(content).includes("\r"), name).toBe(windowsEndings.includes(name.replace(".brokenyard/original/", "")));
  });

  test("the same files always make the same ZIP, and it stays small", async () => {
    const [one, two] = [zip(await caseFiles(repo, folder)), zip(await caseFiles(repo, folder))];
    expect(Buffer.from(one).equals(Buffer.from(two))).toBe(true);
    expect(one.length).toBeLessThan(200_000);
  });

  test("the case page promises the same checks the script runs", () => {
    const steps = [...read(`cases/${folder}/check.sh`).matchAll(/^step "([^"]+)" "[^"]+" (\d)/gm)];
    expect(steps.map(([, name]) => name)).toEqual(guide.parse(parse(read(`cases/${folder}/content/en/guide.yaml`))).checks);
    const { hints } = caseFile.parse(parse(read(`cases/${folder}/case.yaml`)));
    for (const [, , hint] of steps) expect(Number(hint)).toBeLessThanOrEqual(hints);
  });

  test("it can't do harm: local ports only, pinned images, and nothing outside its folder", () => {
    const { services, name } = parse(read(`cases/${folder}/broken/docker-compose.yml`)) as { name: string; services: Record<string, Service> };
    expect(name).toBe(`brokenyard-${folder.slice(0, 2)}`);
    for (const [service, config] of Object.entries(services)) {
      for (const port of config.ports ?? []) expect(port, service).toMatch(/^127\.0\.0\.1:\d+:\d+$/);
      for (const volume of config.volumes ?? []) expect(volume, service).toMatch(/^(\.\/[\w/-]+|[\w-]+):\/[\w./-]+(:ro)?$/);
      // Made on the laptop itself, from code that's in the download.
      if (config.image && !config.image.startsWith("corner-shop:")) expect(config.image, service).toMatch(/@sha256:[\da-f]{64}$/);
      for (const risky of ["privileged", "network_mode", "cap_add", "devices", "pid", "ipc", "security_opt"]) expect(config, service).not.toHaveProperty(risky);
    }
  });
});

// Git Bash on Windows turns an argument like /data into C:/Program Files/Git/data. Inside quotes it's left alone.
test.each(published)("%s: every docker command on the page also works in Git Bash", (folder) => {
  const { tools } = guide.parse(parse(read(`cases/${folder}/content/en/guide.yaml`)));
  const inText = [...(read(`cases/${folder}/content/en/hints.md`) + read(`cases/${folder}/content/en/guide.yaml`)).matchAll(/`(docker [^`]+)`/g)].map(([, command]) => command!);
  for (const command of [...tools.map(([one]) => one), ...inText]) expect(command.replace(/"[^"]*"|'[^']*'/g, ""), command).not.toMatch(/ \//);
});

test("the shop's image is pinned, and the script stays out of everything else", () => {
  expect(read("cases/_shared/shop/Dockerfile")).toMatch(/^FROM \S+@sha256:[\da-f]{64}$/m);
  const code = ["tools/yard", "cases/_shared/checks.sh", "cases/_shared/orders.sh", ...published.map((folder) => `cases/${folder}/check.sh`)].map((path) => read(path).replace(/^\s*#.*$/gm, "")).join("\n");
  // And always with -f: in a terminal, rm stops and asks about files that are read-only.
  expect(code).not.toMatch(/\bsudo\b|\bprune\b|(?<!volume |image )\brm -(?!rf shop\/node_modules|rf \.brokenyard\/)|\bwget\b|https:/);
  expect(code.match(/http:\/\/[^/:$"]+/g)).toEqual(expect.arrayContaining(["http://127.0.0.1"]));
  expect(new Set(code.match(/http:\/\/[\w.]+/g))).toEqual(new Set(["http://127.0.0.1", "http://localhost"]));
});
