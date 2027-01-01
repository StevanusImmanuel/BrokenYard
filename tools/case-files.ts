// Puts together what someone downloads for a case. The website zips it, and the tests run it.
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { caseFile } from "contract";
import { guide } from "contract/case-content";
import { zipSync, type Zippable } from "fflate";
import { parse } from "yaml";

/** File contents by their path in the download. */
export type Files = Record<string, Uint8Array>;

const PORT = 8080;
/** The same for every file, so the same case always gives the same ZIP. */
const WHEN = new Date(2026, 0, 1);
const IGNORED = new Set(["node_modules", ".DS_Store"]);
const text = (lines: string[]) => new TextEncoder().encode(`${lines.join("\n")}\n`);
const quoted = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`;

async function readFolder(folder: string, as = ""): Promise<Files> {
  const files: Files = {};
  if (!existsSync(folder)) return files;
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (IGNORED.has(entry.name)) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) Object.assign(files, await readFolder(path, `${as}${entry.name}/`));
    // Git on Windows can check files out with Windows line endings, and Bash trips over those.
    else files[as + entry.name] = text((await readFile(path, "utf8")).trimEnd().split(/\r?\n/));
  }
  return files;
}

/** `repo` is the folder of the whole project, and `folder` is one in cases/, like "01-shop-down-after-update". */
export async function caseFiles(repo: string, folder: string): Promise<Files> {
  const home = join(repo, "cases", folder);
  const { id, slug, title, salt, startsBroken, otherPorts, windowsEndings, withoutCode } = caseFile.parse(parse(await readFile(join(home, "case.yaml"), "utf8")));
  const { open } = guide.parse(parse(await readFile(join(home, "content/en/guide.yaml"), "utf8")));
  const broken = { ...(await readFolder(join(repo, "cases/_shared/shop"), "shop/")), ...(await readFolder(join(repo, "cases/_shared/database"), "database/")), ...(await readFolder(join(home, "broken"))) };

  for (const path of windowsEndings) {
    const content = broken[path];
    if (!content) throw new Error(`cases/${folder} has no ${path}`);
    broken[path] = new TextEncoder().encode(new TextDecoder().decode(content).replaceAll("\n", "\r\n"));
  }

  // A server only has images. What those are made from goes where nobody has to look.
  const code: Files = {};
  for (const path of withoutCode ? Object.keys(broken).filter((one) => one.startsWith("shop/")) : []) {
    code[`.brokenyard/code/${path.slice(5)}`] = broken[path]!;
    delete broken[path];
  }

  const files: Files = {
    ...broken,
    ...code,
    yard: text([(await readFile(join(repo, "tools/yard"), "utf8")).replaceAll("\r\n", "\n").trimEnd()]),
    "README.txt": text([
      `BrokenYard case ${id}: ${title}`,
      "",
      "Open a terminal in this folder. On Windows, use Git Bash or WSL.",
      "Then paste the start command from the case page. It looks like this:",
      "",
      "  ./yard start --session YOURCODE",
      "",
      'If it says "permission denied", put bash in front: bash yard start --session YOURCODE',
      "",
      "What's in here:",
      "",
      "  docker-compose.yml   What runs, and how it fits together",
      ...(withoutCode ? [] : ["  shop/                The shop's code"]),
      "  yard                 The script that starts and checks the case. It's plain text, so have a look.",
      "  .brokenyard/         What the script uses, with a copy of the original files. Peeking at check.sh may spoil it.",
      "",
      `The case page: /app/cases/${slug}`,
      "The source: https://github.com/StevanusImmanuel/BrokenYard (AGPL-3.0)",
    ]),
    ".brokenyard/case": text([`CASE_ID=${quoted(id)}`, `SALT=${quoted(salt)}`, `PORT=${PORT}`, `PORTS=${quoted([PORT, ...otherPorts].join(" "))}`, `STARTS_BROKEN=${quoted(startsBroken ? "yes" : "")}`, `NOTE=${quoted(open.after.replace(/^\.\s*/, ""))}`]),
    ".brokenyard/shop-checks.sh": text([(await readFile(join(repo, "cases/_shared/checks.sh"), "utf8")).replaceAll("\r\n", "\n").trimEnd()]),
    ".brokenyard/check.sh": text([(await readFile(join(home, "check.sh"), "utf8")).replaceAll("\r\n", "\n").trimEnd()]),
  };
  // Makes what you can't download: files that are too big, older releases, or orders that were already there.
  const prepare = join(home, "prepare.sh");
  if (existsSync(prepare)) {
    const script = (await readFile(prepare, "utf8")).replaceAll("\r\n", "\n").trimEnd();
    files[".brokenyard/prepare.sh"] = text([script]);
    if (script.includes("orders.sh")) files[".brokenyard/orders.sh"] = text([(await readFile(join(repo, "cases/_shared/orders.sh"), "utf8")).replaceAll("\r\n", "\n").trimEnd()]);
  }
  // What the image is built from first, in a case about old images.
  Object.assign(files, await readFolder(join(home, "before"), ".brokenyard/before/"));
  for (const [path, content] of Object.entries(broken)) files[`.brokenyard/original/${path}`] = content;
  return files;
}

/** The ZIP. `yard` can be run straight away on macOS and Linux. */
export function zip(files: Files): Uint8Array<ArrayBuffer> {
  const entries: Zippable = {};
  for (const [path, content] of Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))) {
    entries[path] = [content, { os: 3, attrs: (path === "yard" ? 0o100755 : 0o100644) << 16, mtime: WHEN }];
  }
  return new Uint8Array(zipSync(entries, { level: 9 }));
}
