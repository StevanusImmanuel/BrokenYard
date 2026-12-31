// Reads cases/ while the site is built, and stops the build if a case is put together wrong.
import { caseFile } from "contract";
import { guide, readHints } from "contract/case-content";
import { parse } from "yaml";

const files = import.meta.glob<string>("../../../../cases/*/case.yaml", { query: "?raw", import: "default", eager: true });
const hintFiles = import.meta.glob<string>("../../../../cases/*/content/en/hints.md", { query: "?raw", import: "default", eager: true });

const guides = import.meta.glob<string>("../../../../cases/*/content/en/guide.yaml", { query: "?raw", import: "default", eager: true });
const stories = import.meta.glob<string>("../../../../cases/*/content/en/story.md", { query: "?raw", import: "default", eager: true });

export const cases = Object.entries(files)
  .map(([path, text]) => {
    const folder = path.split("/").at(-2) ?? "";
    const result = caseFile.safeParse(parse(text));
    if (!result.success) throw new Error(`cases/${folder}/case.yaml: ${result.error.message}`);
    const one = result.data;
    if (folder !== `${one.id}-${one.slug}`) throw new Error(`cases/${folder} should be called ${one.id}-${one.slug}`);

    const hintText = hintFiles[path.replace("case.yaml", "content/en/hints.md")];
    const hintList = readHints(hintText ?? "");
    const hints = hintList.length;
    if (one.published && hints !== one.hints) throw new Error(`cases/${folder} promises ${one.hints} hints but hints.md has ${hints}`);
    const guideText = guides[path.replace("case.yaml", "content/en/guide.yaml")];
    if (one.published && !guideText) throw new Error(`cases/${folder} is published but has no guide.yaml`);
    return { ...one, hintList, guide: guideText ? guide.parse(parse(guideText)) : undefined, story: stories[path.replace("case.yaml", "content/en/story.md")]?.trim() ?? "" };
  })
  .sort((a, b) => a.id.localeCompare(b.id));
