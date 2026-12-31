import { expect, test } from "vitest";
import { earnedBadges } from "../src/index";

test("nothing solved, no badges", () => {
  expect(earnedBadges([])).toEqual([]);
});

test("the first solve earns First Bolt, even with hints or after giving up", () => {
  expect(earnedBadges([{ caseId: "01", hintsOpened: 3, gaveUp: true }])).toEqual(["first-bolt"]);
});
