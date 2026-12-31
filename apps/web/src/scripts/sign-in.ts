// The sign-in button. It asks the API for GitHub's address and goes there, and the gate opens on the way.
const root = document.documentElement;
const house = document.querySelector<HTMLElement>("[data-gatehouse]")!;
const button = document.querySelector<HTMLButtonElement>("[data-sign-in]")!;
const notice = document.querySelector<HTMLElement>("[data-notice]")!;
const failed = document.querySelector<HTMLTemplateElement>("[data-failed]")!;
const stuck = document.querySelector<HTMLElement>("[data-stuck]")!;
const github = document.querySelector<HTMLAnchorElement>("[data-github]")!;
const cord = document.querySelector<HTMLElement>("[data-cord]");
const bird = document.querySelector<HTMLElement>("[data-cron] .cron");
const dog = house.querySelector<HTMLElement>("[data-grep]");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const label = button.textContent;

/** Long enough to see the gate open. The request runs at the same time, so a slow one isn't made slower. */
const SHOW_MS = 1500;
const GIVE_UP_MS = 10_000;

function setGate(open: boolean) {
  house.dataset.state = open ? "open" : "closed";
  root.dataset.power = open ? "on" : "off";
  cord?.style.setProperty("--pulled", open ? "1" : "0.55");
  bird?.toggleAttribute("data-away", open);
  if (dog) dog.dataset.mood = open ? "happy" : (dog.dataset.rest ?? "waiting");
  button.setAttribute("aria-disabled", String(open));
  button.textContent = open ? (button.dataset.going ?? label) : label;
  if (!open) stuck.hidden = true;
}

/** Only ever send people to GitHub's own sign-in, whatever the reply says. */
function isGitHub(address: unknown): address is string {
  if (typeof address !== "string") return false;
  try {
    const { origin, pathname } = new URL(address);
    return origin === "https://github.com" && pathname.startsWith("/login/");
  } catch {
    return false;
  }
}

async function askForAddress() {
  const reply = await fetch("/api/auth/sign-in/social", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      provider: "github",
      callbackURL: "/app/cases",
      errorCallbackURL: "/sign-in/cancelled",
    }),
    signal: AbortSignal.timeout(GIVE_UP_MS),
  });
  if (!reply.ok) throw new Error(`Sign-in answered ${reply.status}`);
  const { url } = (await reply.json()) as { url?: unknown };
  if (!isGitHub(url)) throw new Error("Sign-in answered with an address that isn't GitHub");
  return url;
}

button.addEventListener("click", async () => {
  if (house.dataset.state === "open") return;
  notice.replaceChildren();
  setGate(true);
  const seen = new Promise((done) => setTimeout(done, calm.matches ? 0 : SHOW_MS));
  try {
    const address = await askForAddress();
    github.href = address;
    stuck.hidden = false;
    await seen;
    location.assign(address);
  } catch {
    setGate(false);
    notice.replaceChildren(failed.content.cloneNode(true));
  }
});

// Coming back with the browser's Back button shows the page as it was left, gate open. Close it again.
addEventListener("pageshow", (e) => {
  if (e.persisted) setGate(false);
});

house.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  const box = house.getBoundingClientRect();
  house.style.setProperty("--x", `${Math.round(e.clientX - box.left)}px`);
  house.style.setProperty("--y", `${Math.round(e.clientY - box.top)}px`);
});

cord?.style.setProperty("--pulled", "0.55");

// Keeps this file its own module, so its names stay private.
export {};
