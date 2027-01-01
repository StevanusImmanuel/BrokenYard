// Every case in cases/. A test fails when one is missing here.
import { caseFile } from "contract";
import { readDebrief } from "contract/case-content";
import { parse } from "yaml";
import case01 from "../../../cases/01-shop-down-after-update/case.yaml";
import debrief01 from "../../../cases/01-shop-down-after-update/content/en/debrief.md";
import case02 from "../../../cases/02-every-deploy-wipes-the-data/case.yaml";
import debrief02 from "../../../cases/02-every-deploy-wipes-the-data/content/en/debrief.md";
import case03 from "../../../cases/03-site-up-but-502/case.yaml";
import debrief03 from "../../../cases/03-site-up-but-502/content/en/debrief.md";
import case04 from "../../../cases/04-container-runs-browser-disagrees/case.yaml";
import debrief04 from "../../../cases/04-container-runs-browser-disagrees/content/en/debrief.md";
import case05 from "../../../cases/05-two-services-one-port/case.yaml";
import debrief05 from "../../../cases/05-two-services-one-port/content/en/debrief.md";
import case06 from "../../../cases/06-database-refuses-to-start/case.yaml";
import debrief06 from "../../../cases/06-database-refuses-to-start/content/en/debrief.md";
import case07 from "../../../cases/07-fixed-but-old-version-shows/case.yaml";
import debrief07 from "../../../cases/07-fixed-but-old-version-shows/content/en/debrief.md";
import { Refusal } from "./errors";

const files: [file: string, debrief?: string][] = [[case01, debrief01], [case02, debrief02], [case03, debrief03], [case04, debrief04], [case05, debrief05], [case06, debrief06], [case07, debrief07]];

export const cases = files.map(([file, debrief]) => ({ ...caseFile.parse(parse(file)), debrief: debrief ? readDebrief(debrief) : undefined }));

/** A case people can open. Anything else doesn't exist as far as they know. */
export function openCase(id: string) {
  const found = cases.find((one) => one.id === id && one.published);
  if (!found?.debrief) throw new Refusal("NOT_FOUND");
  return { ...found, debrief: found.debrief };
}
