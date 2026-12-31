import { expect, test } from "vitest";
import { completionCode, normalizeCode } from "../src/index";

// tools/yard has to print exactly these. If one changes, both sides change.
test.each([
  ["AB12CD34", "K01-418B-AE6B"],
  ["XY98ZW76", "K01-5F3A-913F"],
])("session %s gets %s for case 01", async (session, code) => {
  expect(await completionCode(session, "01", "example-salt-01")).toBe(code);
});

test("another case or another salt gives another code", async () => {
  const code = await completionCode("AB12CD34", "01", "example-salt-01");
  expect(await completionCode("AB12CD34", "02", "example-salt-01")).not.toContain(code.slice(4));
  expect(await completionCode("AB12CD34", "01", "example-salt-02")).not.toBe(code);
});

test.each(["  k01-418b-ae6b\n", "K01 418B AE6B", "K01418BAE6B", "K01–418B–AE6B"])("%j still counts as the same code", (typed) => {
  expect(normalizeCode(typed)).toBe("K01-418B-AE6B");
});

test("a mistyped letter still has the shape of a code, so it can be called wrong", () => {
  expect(normalizeCode("k01-wxyz-12o4")).toBe("K01-WXYZ-12O4");
});

test.each(["", "hello", "K01-418B", "K01-418B-AE6B-0", "X01-418B-AE6B"])("%j isn't a code", (typed) => {
  expect(normalizeCode(typed)).toBeNull();
});
