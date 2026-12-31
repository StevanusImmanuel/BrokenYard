import { expect, test } from "@playwright/test";

test("says what BrokenYard is and offers sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/BrokenYard/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Fix broken servers before it's your job to.",
  );
  await expect(page.getByRole("link", { name: "Sign in with GitHub" })).toHaveCount(2);
});

test("keeps Setup out of the way until you're signed in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText([
    "About",
    "Sign in",
  ]);
  await expect(page.getByRole("link", { name: "Setup" })).toHaveCount(0);
});

test("lists all 20 cases and nine badges", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-case-row]")).toHaveCount(20);
  await expect(page.getByRole("region", { name: "Keep the parts you earn" }).getByRole("listitem")).toHaveCount(9);
});

test("a tag on the scrap pile points at its case", async ({ page }) => {
  await page.goto("/");
  const grep = page.getByRole("button", { name: "Grep, the yard dog. Pet him" }).first();
  await expect(grep).toHaveAttribute("data-mood", "waiting");

  // Click the label itself: the middle of the link's box is the empty space beside its string.
  await page.getByRole("link", { name: "Case 02, every deploy wipes the data" }).getByText("02").click();
  await expect(page).toHaveURL(/#case-02$/);
  await expect(page.locator("#case-02")).toBeInViewport();
  await expect(page.locator("#case-02")).not.toHaveCSS("box-shadow", "none");
  await expect(page.locator("#case-01")).toHaveCSS("box-shadow", "none");
  await expect(grep).toHaveAttribute("data-mood", "sniffing");
});

test("Grep can be petted from the keyboard, then calms down", async ({ page }) => {
  await page.goto("/");
  const grep = page.getByRole("button", { name: "Grep, the yard dog. Pet him" }).first();
  await grep.focus();
  await page.keyboard.press("Enter");
  await expect(grep).toHaveAttribute("data-mood", "happy");
  await expect(grep).toHaveAttribute("data-mood", "waiting", { timeout: 4000 });
});
