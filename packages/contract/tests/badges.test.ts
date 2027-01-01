import { expect, test } from "vitest";
import { earnedBadges } from "../src/index";

const solved = (count: number, how = { hintsOpened: 1, gaveUp: false }) => Array.from({ length: count }, (_, i) => ({ caseId: `0${i + 1}`, ...how }));

test("nothing solved, no badges", () => {
  expect(earnedBadges([])).toEqual([]);
});

test("the first solve earns First Bolt, even with hints or after giving up", () => {
  expect(earnedBadges([{ caseId: "01", hintsOpened: 3, gaveUp: true }])).toEqual(["first-bolt"]);
});

test("five solves earn Hands Dirty, and all of the basics earn Basics Done", () => {
  expect(earnedBadges(solved(4))).toEqual(["first-bolt"]);
  expect(earnedBadges(solved(5))).toEqual(["first-bolt", "hands-dirty"]);
  expect(earnedBadges(solved(7))).toEqual(["first-bolt", "hands-dirty", "basics-done"]);
  expect(earnedBadges([...solved(6), { caseId: "08", hintsOpened: 1, gaveUp: false }])).not.toContain("basics-done");
});

test("No Peeking takes five without a hint, and looking at the answer is peeking", () => {
  const clean = { hintsOpened: 0, gaveUp: false };
  expect(earnedBadges(solved(5, clean))).toContain("no-peeking");
  expect(earnedBadges(solved(4, clean))).not.toContain("no-peeking");
  expect(earnedBadges(solved(7, { hintsOpened: 0, gaveUp: true }))).not.toContain("no-peeking");
});

test("three best answers earn Good Neighbor, without solving anything", () => {
  expect(earnedBadges([], 2)).toEqual([]);
  expect(earnedBadges([], 3)).toEqual(["good-neighbor"]);
});

test("ten solves are Halfway There", () => {
  const ten = Array.from({ length: 10 }, (_, i) => ({ caseId: String(i + 1).padStart(2, "0"), hintsOpened: 1, gaveUp: false }));
  expect(earnedBadges(ten.slice(1))).not.toContain("halfway-there");
  expect(earnedBadges(ten)).toContain("halfway-there");
});

test("all of 16 to 20 are the Night Shift, and all 20 make you Workshop Chief", () => {
  const everything = Array.from({ length: 20 }, (_, i) => ({ caseId: String(i + 1).padStart(2, "0"), hintsOpened: 1, gaveUp: false }));
  expect(earnedBadges(everything.slice(15))).toContain("night-shift");
  expect(earnedBadges(everything.slice(16))).not.toContain("night-shift");
  expect(earnedBadges(everything)).toContain("workshop-chief");
  expect(earnedBadges(everything.slice(1))).not.toContain("workshop-chief");
});

test("all of 08 to 15 are Past the Middle", () => {
  const middle = ["08", "09", "10", "11", "12", "13", "14", "15"].map((caseId) => ({ caseId, hintsOpened: 1, gaveUp: false }));
  expect(earnedBadges(middle)).toContain("past-the-middle");
  expect(earnedBadges(middle.slice(1))).not.toContain("past-the-middle");
});
