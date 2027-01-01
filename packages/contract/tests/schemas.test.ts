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

test("a name can't be empty to look at, or turn the text around it", () => {
  const edit = (displayName: string, bio: string | null = null) => profileEdit.safeParse({ displayName, username: "rani", bio });
  for (const blank of ["", "  ", "\u200b", "\u3164\u3164", "\u202e \u2066", "\u2800", "\ufeff"]) expect(edit(blank).success, JSON.stringify(blank)).toBe(false);
  expect(edit("\u202eRani\n\n Putri\u200b ").data?.displayName).toBe("Rani Putri");
  // Real names and emoji stay as they are.
  for (const name of ["Nguyễn Văn", "محمد", "ราณี", "👩‍💻 Rani", "می‌خواهم"]) expect(edit(name).data?.displayName).toBe(name);
  expect(edit("Rani", "one\ntwo").data?.bio).toBe("one\ntwo");
});

test("nobody can slip a role into their profile", () => {
  expect(profileEdit.safeParse({ displayName: "Rani", username: "ranip", bio: null, role: "moderator" }).success).toBe(false);
});
