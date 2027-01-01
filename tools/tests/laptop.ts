// Runs a case the way someone does on their laptop, from the files they'd download.
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { unzipSync } from "fflate";
import { caseFiles, zip } from "../case-files.ts";

export const repo = join(import.meta.dirname, "../..");
export const SESSION = "AB12CD34";

export interface Result {
  status: number | null;
  output: string;
}
export async function download(folder: string) {
  const home = mkdtempSync(join(tmpdir(), "yard-"));
  for (const [path, content] of Object.entries(unzipSync(zip(await caseFiles(repo, folder))))) {
    mkdirSync(dirname(join(home, path)), { recursive: true });
    writeFileSync(join(home, path), content);
  }
  const run = (command: string, { args = [], input = "", env = {} }: { args?: string[]; input?: string; env?: NodeJS.ProcessEnv } = {}): Result => {
    const { status, stdout, stderr } = spawnSync(command, args, { cwd: home, input, env: { ...process.env, ...env }, encoding: "utf8" });
    return { status, output: stdout + stderr };
  };
  return {
    home,
    run,
    // Started through bash, because unpacking like this loses the permission to run it.
    yard: (args: string, options: { input?: string; env?: NodeJS.ProcessEnv } = {}) => run("bash", { ...options, args: ["yard", ...args.split(" ").filter(Boolean)] }),
    /** Puts changed files over the ones in the case and applies them, like someone fixing it would. */
    apply: (from: string) => {
      cpSync(from, home, { recursive: true, filter: (path) => basename(path) !== "apply.sh" });
      // Most fixes are a change in a file. Some are something you run.
      const script = join(from, "apply.sh");
      if (existsSync(script)) return void run("bash", { args: [script] });
      const result = run("docker", { args: ["compose", "up", "--detach", "--build", "--force-recreate"] });
      if (result.status !== 0) throw new Error(result.output);
    },
  };
}
export type Laptop = Awaited<ReturnType<typeof download>>;

/** A folder with pretend programs, to put at the front of PATH. */
export function pretend(programs: Record<string, string>) {
  const folder = mkdtempSync(join(tmpdir(), "bin-"));
  for (const [name, script] of Object.entries(programs)) {
    writeFileSync(join(folder, name), `#!/usr/bin/env bash\n${script}\n`);
    chmodSync(join(folder, name), 0o755);
  }
  return { PATH: `${folder}:${process.env.PATH}` };
}

export const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8" }).trim();
/** Everything Docker has that belongs to a case. */
export const leftovers = (id: string) => {
  const mine = ["--filter", `label=com.docker.compose.project=brokenyard-${id}`, "--quiet"];
  return [docker("ps", "--all", ...mine), docker("volume", "ls", ...mine), docker("network", "ls", ...mine), docker("image", "ls", ...mine)].join("");
};
