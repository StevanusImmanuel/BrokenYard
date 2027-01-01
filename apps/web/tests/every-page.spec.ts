import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { samples } from "../src/lib/samples";

test.beforeEach(async ({ page }) => {
  await page.route("/api/me", (route) => route.fulfill({ json: route.request().headers().referer?.includes("moderation") ? samples.admin : samples.going }));
  await page.route(/\/api\/moderation/, (route) => route.fulfill({ json: { posts: [], next: null, waiting: 0, hidden: 0, suspended: 0, unanswered: 0 } }));
  await page.route(/\/api\/discussions/, (route) => route.fulfill({ json: { questions: [], next: null } }));
});

test("things that swing in don't make a phone slide sideways", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/about", "/app/wall"]) {
    await page.goto(path);
    await page.evaluate(() => scrollBy(60, 0));
    expect(await page.evaluate(() => scrollX)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});

// Rules that hold for every page.
for (const path of ["/", "/setup", "/app", "/app/cases", "/app/wall", "/app/settings", "/app/community", "/app/community/ask", "/app/community/question", "/app/moderation", "/app/cases/shop-down-after-update", "/about", "/sign-in", "/sign-in/ended", "/sign-in/cancelled", "/errors/403", "/errors/suspended", "/errors/429", "/errors/500", "/errors/502", "/errors/503", "/errors/504"]) {
  for (const width of [320, 360, 768, 1024, 1280, 1920]) {
    test(`${path} spills nothing over the side at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      // Without motion, because the page clips what swings past the edge and that would hide a real spill.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      const spill = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(spill).toBe(0);
    });
  }

  test(`${path} has no accessibility problems axe can find`, async ({ page }) => {
    // Check the page as it ends up, not halfway through a fade.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });

  test(`${path} works under the planned security headers, with nothing from other sites`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("request", (r) => {
      if (!r.url().startsWith("http://localhost:4321/")) problems.push(`outside request: ${r.url()}`);
    });
    await page.route(path, async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy":
            "default-src 'self'; img-src 'self' https://avatars.githubusercontent.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://github.com",
        },
      });
    });
    await page.goto(path);
    const grep = page.getByRole("button", { name: /^Grep, the yard dog/ }).first();
    await grep.click();
    await expect(grep).toHaveAttribute("data-mood", "happy");
    expect(problems).toEqual([]);
  });
}
