// Parts of the page that hold still while you scroll, and let the scroll play their scene.
// Without JavaScript, or with motion turned down, they're ordinary parts of the page.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const MENU = 66;

interface Pin {
  el: HTMLElement;
  body: HTMLElement;
  /** Scroll positions between which it holds. */
  start: number;
  length: number;
  lead: number;
  isHolding: boolean;
  /** From 0 to 1. Runs after the scroll instead of jumping along, so a mouse wheel looks smooth too. */
  shown: number;
  speed: number;
  scenes: ((p: number) => void)[];
}

// The height that stays the same when a phone's address bar comes and goes.
const screenHeight = () => document.documentElement.clientHeight;

const pins: Pin[] = calm.matches
  ? []
  : [...document.querySelectorAll<HTMLElement>("[data-pin]")].map((el) => ({ el, body: el.firstElementChild as HTMLElement, start: 0, length: 0, lead: 0, isHolding: false, shown: -1, speed: Number(el.dataset.speed ?? 3), scenes: [] }));

function measure() {
  for (const pin of pins) {
    const { el, body } = pin;
    const height = body.offsetHeight;
    // In the middle of what's left under the menu.
    const room = screenHeight() - MENU - height;
    const isPhone = innerWidth < 768;
    const top = room > 0 ? MENU + room / 2 : el.dataset.tooTall === "top" && isPhone ? MENU : MENU + room;
    pin.isHolding = innerWidth >= Number(el.dataset.from ?? 0) && !(el.dataset.tooTall === "skip" && room < 0);
    pin.length = pin.isHolding ? Number(el.dataset.pin) * screenHeight() : 0;
    pin.lead = Number(el.dataset.lead ?? 0) * screenHeight();
    el.style.height = pin.isHolding ? `${height + pin.length}px` : "";
    body.style.position = pin.isHolding ? "sticky" : "";
    body.style.top = `${top}px`;
    pin.start = -top;
  }
  // Every height is set before this, because they push each other down.
  for (const pin of pins) pin.start += pin.el.getBoundingClientRect().top + scrollY;
}

let last = 0;
let isGoing = false;
function follow(now: number) {
  const seconds = Math.min(0.05, (now - last) / 1000);
  last = now;
  isGoing = false;
  for (const pin of pins) {
    if (!pin.isHolding || !pin.scenes.length) continue;
    const goal = Math.min(1, Math.max(0, (scrollY - pin.start + pin.lead) / (pin.length + pin.lead)));
    if (goal === pin.shown) continue;
    const most = pin.speed * seconds;
    const step = Math.max(-most, Math.min(most, (goal - pin.shown) * Math.min(1, seconds * 12)));
    pin.shown = pin.shown < 0 || Math.abs(goal - pin.shown) < 0.0008 ? goal : pin.shown + step;
    for (const scene of pin.scenes) scene(pin.shown);
    if (pin.shown !== goal) isGoing = true;
  }
  if (isGoing) requestAnimationFrame(follow);
}
function wake() {
  if (isGoing) return;
  isGoing = true;
  last = performance.now();
  requestAnimationFrame(follow);
}

const around = (el: Element) => pins.find((pin) => pin.isHolding && pin.el.contains(el));

/** Plays `scene` with the scroll. False when that part doesn't hold, so the caller shows it finished instead. */
export function playWithScroll(el: Element, scene: (p: number) => void) {
  const pin = around(el);
  pin?.scenes.push(scene);
  wake();
  return pin !== undefined;
}

/** The scroll position where the part around `el` is at `p`. Nothing if it isn't in one. */
export function scrollFor(el: Element, p: number) {
  const pin = around(el);
  return pin && pin.start - pin.lead + p * (pin.length + pin.lead);
}

/** From 0 to 1 while p goes from a to b. */
export const between = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));
export const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Goes a little too far, then settles. */
export const settle = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

measure();
if (pins.length) {
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", () => (measure(), wake()));
  const sizes = new ResizeObserver(() => (measure(), wake()));
  for (const { body } of pins) sizes.observe(body);
  sizes.observe(document.querySelector("main")!);
}
