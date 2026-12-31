// Reads cases/ while the site is built, and stops the build if a case is put together wrong.
import { caseFile } from "contract";
import { parse } from "yaml";

const files = import.meta.glob<string>("../../../../cases/*/case.yaml", { query: "?raw", import: "default", eager: true });
const hintFiles = import.meta.glob<string>("../../../../cases/*/content/en/hints.md", { query: "?raw", import: "default", eager: true });

const stories = import.meta.glob<string>("../../../../cases/*/content/en/story.md", { query: "?raw", import: "default", eager: true });

export const cases = Object.entries(files)
  .map(([path, text]) => {
    const folder = path.split("/").at(-2) ?? "";
    const result = caseFile.safeParse(parse(text));
    if (!result.success) throw new Error(`cases/${folder}/case.yaml: ${result.error.message}`);
    const one = result.data;
    if (folder !== `${one.id}-${one.slug}`) throw new Error(`cases/${folder} should be called ${one.id}-${one.slug}`);

    const hints = hintFiles[path.replace("case.yaml", "content/en/hints.md")]?.match(/^\d+\. /gm)?.length ?? 0;
    if (one.published && hints !== one.hints) throw new Error(`cases/${folder} promises ${one.hints} hints but hints.md has ${hints}`);
    return { ...one, story: stories[path.replace("case.yaml", "content/en/story.md")]?.trim() ?? "" };
  })
  .sort((a, b) => a.id.localeCompare(b.id));
