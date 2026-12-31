import { expect, test, type Page } from "@playwright/test";

const api = "**/api/auth/sign-in/social";
const github = "https://github.com/login/oauth/authorize?client_id=test&state=abc";
const button = (page: Page) => page.getByRole("button", { name: "Sign in with GitHub" });
const scene = (page: Page) => page.locator("[data-gatehouse]");

async function fakeGitHub(page: Page) {
  await page.route("https://github.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>GitHub</title>" }),
  );
}

test("every sign-in link on the front page leads to the gate", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Sign in with GitHub" }).first()).toHaveAttribute("href", "/sign-in");
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in to start fixing");
  await expect(scene(page)).toHaveAttribute("data-state", "closed");
});

test("signing in opens the gate, then goes to GitHub", async ({ page }) => {
  await fakeGitHub(page);
  let sent: unknown;
  await page.route(api, async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { url: github, redirect: true } });
  });
  await page.goto("/sign-in");
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(scene(page)).toHaveAttribute("data-state", "open");
  await expect(page.getByRole("link", { name: "Open GitHub yourself" })).toHaveAttribute("href", github);
  await expect(page).toHaveURL(github);
  expect(sent).toEqual({ provider: "github", callbackURL: "/app", errorCallbackURL: "/sign-in/cancelled" });
});

test("clicking twice only asks once", async ({ page }) => {
  await fakeGitHub(page);
  let asked = 0;
  await page.route(api, async (route) => {
    asked++;
    await route.fulfill({ json: { url: github, redirect: true } });
  });
  await page.goto("/sign-in");
  await button(page).dblclick();
  await expect(page).toHaveURL(github);
  expect(asked).toBe(1);
});

for (const [what, reply] of [
  ["the server says no", { status: 500, json: { message: "secret detail" } }],
  ["the server can't be found", { status: 404, body: "" }],
  ["the reply points somewhere that isn't GitHub", { json: { url: "https://github.com.evil.example/login" } }],
] as const) {
  test(`stays put and says so when ${what}`, async ({ page }) => {
    await page.route(api, (route) => route.fulfill(reply));
    await page.goto("/sign-in");
    await button(page).click();
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("Sign-in isn't working right now");
    await expect(alert).not.toContainText("secret detail");
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(scene(page)).toHaveAttribute("data-state", "closed");
    await expect(button(page)).toBeEnabled();
  });
}

test("says so when there's no connection, and works on the next try", async ({ page }) => {
  await fakeGitHub(page);
  await page.route(api, (route) => route.abort(), { times: 1 });
  await page.goto("/sign-in");
  await button(page).click();
  await expect(page.getByRole("alert")).toContainText("Sign-in isn't working right now");
  await page.route(api, (route) => route.fulfill({ json: { url: github, redirect: true } }));
  await button(page).click();
  await expect(page).toHaveURL(github);
});

test("coming back after a session ended", async ({ page }) => {
  await page.goto("/sign-in/ended");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome back");
  await expect(page.getByText("Your session ended")).toBeVisible();
  await expect(button(page)).toBeVisible();
});

test("coming back after cancelling on GitHub", async ({ page }) => {
  await page.goto("/sign-in/cancelled");
  await expect(page.getByText("You didn't finish signing in")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Grep/ })).toHaveAttribute("data-mood", "puzzled");
});

for (const [width, height] of [[360, 740], [390, 800], [1280, 720], [1920, 1000]] as const) {
  test(`the button is in view without scrolling at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/sign-in");
    await expect(button(page)).toBeInViewport({ ratio: 1 });
  });
}

test("the whole page fits a small laptop without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/sign-in");
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(720);
});

test("goes straight to GitHub when motion is turned down", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fakeGitHub(page);
  await page.route(api, (route) => route.fulfill({ json: { url: github, redirect: true } }));
  await page.goto("/sign-in");
  await button(page).click();
  await expect(page).toHaveURL(github, { timeout: 900 });
});

test("says it needs JavaScript when there isn't any", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/sign-in");
  await expect(page.locator("noscript p", { hasText: "Signing in needs JavaScript." })).toBeVisible();
  await context.close();
});

test("the torch lights the ground, and never covers the moon or the card", async ({ page }) => {
  await page.goto("/sign-in");
  // What's stacked at a spot, front to back. Decorations ignore the pointer, so switch that off to see them.
  await page.addStyleTag({ content: ".gatehouse * { pointer-events: auto !important; }" }).catch(() => {});
  const stack = (x: number, y: number) =>
    page.evaluate(
      ([left, top]) =>
        document.elementsFromPoint(left!, top!).flatMap((el) => {
          const layer = el.closest("[data-layer]")?.getAttribute("data-layer");
          return layer ? [layer] : [];
        }),
      [x, y],
    );
  const middle = async (selector: string) => {
    const box = (await page.locator(selector).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };

  const moon = await stack(...(await middle("[data-layer=moon]")));
  expect(moon.indexOf("moon")).toBeLessThan(moon.indexOf("torch"));

  const ground = await stack(20, page.viewportSize()!.height - 20);
  expect(ground).toContain("torch");
  expect(ground.indexOf("torch")).toBeLessThan(ground.indexOf("ground"));

  const card = await stack(...(await middle("[data-layer=card]")));
  expect(card[0]).toBe("card");
});

for (const [width, height] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1152, 800], [1280, 720], [1920, 1000]] as const) {
  test(`the whole moon is in clear sky at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/sign-in");
    const moon = (await page.locator("[data-layer=moon]").boundingBox())!;
    expect(moon.x + moon.width).toBeLessThanOrEqual(width);
    for (const part of ["[data-layer=card]", "[data-layer=sign]"]) {
      const box = (await page.locator(part).boundingBox())!;
      const apart =
        moon.x + moon.width <= box.x || box.x + box.width <= moon.x || moon.y + moon.height <= box.y || box.y + box.height <= moon.y;
      expect(apart, `the moon is behind ${part}`).toBe(true);
    }
  });
}

for (const [next, goes] of [
  ["/app/community/question?id=q1", "/app/community/question?id=q1"],
  ["https://evil.example/app", "/app"],
  ["//evil.example", "/app"],
  ["/app/../../evil", "/app"],
  ["/app\\evil.example", "/app"],
  ["/apple", "/app"],
] as const) {
  test(`signing in on the way to ${next} ends up at ${goes}`, async ({ page }) => {
    await fakeGitHub(page);
    let sent: { callbackURL?: string } = {};
    await page.route(api, async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ json: { url: github, redirect: true } });
    });
    await page.goto(`/sign-in/ended?next=${encodeURIComponent(next)}`);
    await button(page).click();
    await expect(page).toHaveURL(github);
    expect(sent.callbackURL).toBe(goes);
  });
}
