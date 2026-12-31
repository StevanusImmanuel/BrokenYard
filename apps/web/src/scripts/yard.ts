// Everything on the front page that moves with the scroll. Nothing here is needed to read the page:
// without JavaScript, or with motion turned down, it all shows in its final place.
const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

const drifters = all("[data-drift]").map((el) => ({
  el,
  frame: el.closest<HTMLElement>("section, footer") ?? el,
  speed: Number(el.dataset.drift),
  fromBottom: el.hasAttribute("data-from-bottom"),
}));
const swayers = all("[data-sway]").map((el) => ({ el, amount: Number(el.dataset.sway) }));
const belts = all("[data-belt]");
const scrubbed = all("[data-scrub]");
const cron = all("[data-perch]");
const cord = document.querySelector<HTMLElement>("[data-cord]");
const aboutLink = document.querySelector<HTMLElement>("[data-about-link]");
const aboutStart = document.querySelector<HTMLElement>("[data-scrub='door']");
const aboutEnd = document.querySelector<HTMLElement>("#ready");
const story = document.querySelector<HTMLElement>("[data-story]");
const steps = all("[data-step-text]");

function pullCord() {
  if (root.hasAttribute("data-gate")) return;
  const room = root.scrollHeight - innerHeight;
  const done = room < 40 ? 1 : clamp(scrollY / room);
  cord?.style.setProperty("--pulled", String(done));
  root.dataset.power = room - scrollY < 40 ? "on" : "off";
}

function inAbout() {
  if (!aboutStart || !aboutEnd) return false;
  const middle = innerHeight / 2;
  return aboutStart.getBoundingClientRect().top < middle && aboutEnd.getBoundingClientRect().top > middle;
}

function markMenu() {
  if (!aboutLink) return;
  if (inAbout()) aboutLink.setAttribute("aria-current", "location");
  else aboutLink.removeAttribute("aria-current");
}

function tellStory() {
  if (!story) return;
  // On narrow screens the scene covers the top half, so the text counts as soon as it shows below it.
  const line = innerHeight * (innerWidth < 1024 ? 0.86 : 0.62);
  const tops = steps.map((el) => el.getBoundingClientRect().top);
  const step = tops.filter((top) => top < line).length;
  const last = tops.at(-1) ?? Infinity;
  const reach = clamp((line - last) / (innerHeight * 0.24));
  story.dataset.step = String(step);
  story.dataset.fixed = reach === 1 ? "yes" : "no";
  steps.forEach((el, i) => el.toggleAttribute("data-reached", i < step));
  movePlug(calm.matches ? Math.floor(reach) : reach);
}

/** The plug goes from the ground, up over the mailbox, and into the drum. */
function movePlug(t: number) {
  const curve = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c;
  const x = curve(466, 430, 496);
  const y = curve(530, 400, 469);
  const cable = `M330 452C${364 + 20 * t} ${552 - 50 * t} ${x - 58} ${y + 30 + 14 * t} ${x} ${y}`;
  story?.querySelectorAll("[data-cable]").forEach((el) => el.setAttribute("d", cable));
  story?.querySelector("[data-plug]")?.setAttribute("transform", `translate(${x} ${y}) rotate(${14 * (1 - t)})`);
}

function drift() {
  if (calm.matches) return;
  for (const { el, frame, speed, fromBottom } of drifters) {
    const box = frame.getBoundingClientRect();
    if (box.bottom < -200 || box.top > innerHeight + 200) continue;
    const travelled = fromBottom ? Math.max(0, box.bottom - innerHeight) : Math.max(0, -box.top);
    el.style.transform = `translate3d(0, ${(travelled * speed).toFixed(1)}px, 0)`;
  }
  for (const belt of belts) {
    const box = belt.parentElement!.getBoundingClientRect();
    const passed = clamp((innerHeight - box.top) / (innerHeight + box.height));
    const shift = -passed * Math.max(0, belt.scrollWidth - innerWidth);
    belt.style.setProperty("--shift", `${shift.toFixed(1)}px`);
  }
  for (const el of scrubbed) {
    const { top, height } = el.getBoundingClientRect();
    // The door is pinned while it rolls up, and is fully open with some scroll to spare.
    const done =
      el.dataset.scrub === "door"
        ? (66 - top) / ((height - innerHeight + 66) * 0.78)
        : (innerHeight * 0.72 - top) / (innerHeight * 0.5);
    el.style.setProperty("--p", clamp(done).toFixed(3));
  }
  for (const bird of cron) bird.toggleAttribute("data-away", scrollY > innerHeight * 0.22);
}

// Hanging things swing when you scroll, like a pendulum that gets a push.
let angle = 0;
let speed = 0;
let swinging = false;
function swing() {
  speed += -0.035 * angle - 0.07 * speed;
  angle = clamp(angle + speed, -9, 9);
  swinging = Math.abs(angle) > 0.03 || Math.abs(speed) > 0.03;
  if (!swinging) angle = speed = 0;
  for (const { el, amount } of swayers) el.style.rotate = `${(angle * amount).toFixed(2)}deg`;
  if (swinging) requestAnimationFrame(swing);
}

let lastY = scrollY;
let queued = false;
function update() {
  queued = false;
  pullCord();
  markMenu();
  tellStory();
  drift();
  if (!calm.matches) {
    speed += clamp((scrollY - lastY) * 0.012, -1.1, 1.1);
    if (!swinging) {
      swinging = true;
      requestAnimationFrame(swing);
    }
  }
  lastY = scrollY;
}
function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(update);
}

const hidden = all("[data-reveal]");
if (calm.matches) {
  hidden.forEach((el) => el.classList.add("seen"));
} else {
  for (const el of hidden) if (el.getBoundingClientRect().top < innerHeight) el.classList.add("seen");
  root.classList.add("motion");
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, boundingClientRect, target } of entries) {
        // Also show what was jumped past, so nothing is missing on the way back up.
        if (!isIntersecting && boundingClientRect.top > 0) continue;
        target.classList.add("seen");
        watcher.unobserve(target);
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  hidden.forEach((el) => watcher.observe(el));
}

// Addresses here are plain paths and never carry a #. /about is this same page, opened further down,
// and every other jump on the page leaves the address alone.
const isFront = aboutStart !== null;

function goTo(id: string, behavior: ScrollBehavior) {
  const target = id === "top" ? document.body : document.getElementById(id);
  if (!target) return;
  if (id === "top") scrollTo({ top: 0, behavior });
  else target.scrollIntoView({ behavior });
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

function pick(id: string) {
  const picked = document.getElementById(id)?.closest("[id^='case-']");
  if (!picked) return;
  document.querySelector("[data-picked]")?.removeAttribute("data-picked");
  picked.setAttribute("data-picked", "");
  dispatchEvent(new Event("casepicked"));
}

if (isFront) {
  addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = (e.target as Element | null)?.closest("a")?.getAttribute("href");
    if (!href) return;
    const smooth = calm.matches ? "instant" : "smooth";
    if (href.startsWith("#")) {
      e.preventDefault();
      pick(href.slice(1));
      goTo(href.slice(1), smooth);
    } else if (href === "/" || href === "/about") {
      e.preventDefault();
      if (location.pathname !== href) {
        // Remember the place being left, so Back returns to it.
        history.replaceState({ y: scrollY }, "");
        history.pushState(null, "", href);
      }
      goTo(href === "/" ? "top" : "about", smooth);
    }
  });
  // Scrolling in or out of the workshop by hand counts too.
  addEventListener("scrollend", () => {
    const here = inAbout() ? "/about" : "/";
    if (location.pathname !== here) history.replaceState(null, "", here);
  });
  addEventListener("popstate", (e) => {
    const y = (e.state as { y?: number } | null)?.y;
    if (y !== undefined) scrollTo({ top: y, behavior: "instant" });
    else goTo(location.pathname === "/about" ? "about" : "top", "instant");
  });
  // On a reload the browser puts you back where you were by itself.
  const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (root.dataset.start && visit?.type === "navigate") goTo(root.dataset.start, "instant");
}

addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
update();

// Keeps this file its own module, so its names stay private.
export {};
