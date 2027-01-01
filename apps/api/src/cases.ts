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
import case08 from "../../../cases/08-shop-gives-up-too-early/case.yaml";
import debrief08 from "../../../cases/08-shop-gives-up-too-early/content/en/debrief.md";
import case09 from "../../../cases/09-installed-modules-go-missing/case.yaml";
import debrief09 from "../../../cases/09-installed-modules-go-missing/content/en/debrief.md";
import case10 from "../../../cases/10-product-photos-wont-upload/case.yaml";
import debrief10 from "../../../cases/10-product-photos-wont-upload/content/en/debrief.md";
import case11 from "../../../cases/11-script-docker-cant-find/case.yaml";
import debrief11 from "../../../cases/11-script-docker-cant-find/content/en/debrief.md";
import case12 from "../../../cases/12-image-got-too-big/case.yaml";
import debrief12 from "../../../cases/12-image-got-too-big/content/en/debrief.md";
import case13 from "../../../cases/13-monthly-report-kills-the-shop/case.yaml";
import debrief13 from "../../../cases/13-monthly-report-kills-the-shop/content/en/debrief.md";
import case14 from "../../../cases/14-shop-and-database-cant-see-each-other/case.yaml";
import debrief14 from "../../../cases/14-shop-and-database-cant-see-each-other/content/en/debrief.md";
import case15 from "../../../cases/15-healthy-app-unhealthy-container/case.yaml";
import debrief15 from "../../../cases/15-healthy-app-unhealthy-container/content/en/debrief.md";
import case16 from "../../../cases/16-secret-key-in-the-image/case.yaml";
import debrief16 from "../../../cases/16-secret-key-in-the-image/content/en/debrief.md";
import case17 from "../../../cases/17-orders-vanish-on-restart/case.yaml";
import debrief17 from "../../../cases/17-orders-vanish-on-restart/content/en/debrief.md";
import case18 from "../../../cases/18-new-password-locked-out/case.yaml";
import debrief18 from "../../../cases/18-new-password-locked-out/content/en/debrief.md";
import case19 from "../../../cases/19-bad-release-roll-it-back/case.yaml";
import debrief19 from "../../../cases/19-bad-release-roll-it-back/content/en/debrief.md";
import case20 from "../../../cases/20-one-long-night/case.yaml";
import debrief20 from "../../../cases/20-one-long-night/content/en/debrief.md";
import { Refusal } from "./errors";

const files: [file: string, debrief?: string][] = [[case01, debrief01], [case02, debrief02], [case03, debrief03], [case04, debrief04], [case05, debrief05], [case06, debrief06], [case07, debrief07], [case08, debrief08], [case09, debrief09], [case10, debrief10], [case11, debrief11], [case12, debrief12], [case13, debrief13], [case14, debrief14], [case15, debrief15], [case16, debrief16], [case17, debrief17], [case18, debrief18], [case19, debrief19], [case20, debrief20]];

export const cases = files.map(([file, debrief]) => ({ ...caseFile.parse(parse(file)), debrief: debrief ? readDebrief(debrief) : undefined }));

/** A case people can open. Anything else doesn't exist as far as they know. */
export function openCase(id: string) {
  const found = cases.find((one) => one.id === id && one.published);
  if (!found?.debrief) throw new Refusal("NOT_FOUND");
  return { ...found, debrief: found.debrief };
}
