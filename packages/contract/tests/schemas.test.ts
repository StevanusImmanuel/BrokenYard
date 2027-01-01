import { expect, test } from "vitest";
import { caseFile, me, profileEdit, sessionCode } from "../src/index";

const shop = {
  id: "01",
  slug: "shop-down-after-update",
  title: "The shop went down after an update",
  level: "beginner",
  topics: ["networking"],
  hints: 3,
  salt: "example-salt-01",
  published: true,
};

test("a complete case file is fine", () => {
  expect(caseFile.parse(shop)).toEqual({ ...shop, startsBroken: false, otherPorts: [], windowsEndings: [], withoutCode: false });
});

test.each([
  ["a number YAML read without quotes", { id: 1 }],
  ["a slug with spaces", { slug: "shop down" }],
  ["an unknown level", { level: "easy" }],
  ["no topics", { topics: [] }],
  ["a typo in a field name", { publised: true }],
])("a case file with %s is refused", (_, change) => {
  expect(caseFile.safeParse({ ...shop, ...change }).success).toBe(false);
});

test("session codes leave out letters people mix up", () => {
  expect(sessionCode.safeParse("AB12CD34").success).toBe(true);
  for (const bad of ["AB12CD3", "ABILCD34", "AB10CD34", "ab12cd34"]) expect(sessionCode.safeParse(bad).success).toBe(false);
});

test("the account reply never carries an email", () => {
  const reply = me.parse({ username: "ranip", displayName: "Rani Putri", bio: null, photo: null, joinedAt: "2026-12-20T08:00:00.000Z", role: "member", reportsWaiting: 0, bestAnswers: 0, progress: [], badges: [], email: "rani@example.com" });
  expect(reply).not.toHaveProperty("email");
});

test.each(["ab", "Rani", "rani_p", "-rani", "rani-", "a--b", "a".repeat(31), "rani p"])("%j can't be a username", (username) => {
  expect(profileEdit.safeParse({ displayName: "Rani", username, bio: null }).success).toBe(false);
});

test("nobody can slip a role into their profile", () => {
  expect(profileEdit.safeParse({ displayName: "Rani", username: "ranip", bio: null, role: "moderator" }).success).toBe(false);
});
