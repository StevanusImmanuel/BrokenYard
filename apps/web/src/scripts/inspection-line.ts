// The belt on the front page. Moves one crate at a time, and goes wherever you send it.
import { run, wait } from "./motion";
import { scrollFor } from "./pins";

const line = document.querySelector<HTMLElement>("[data-conveyor]");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** One crate and the gap after it. */
const PITCH = 176;
const REST = 4200;
/** How far you scroll to push it one crate on. */
const PUSH = 90;

if (line) {
  const one = <T extends HTMLElement>(selector: string) => line.querySelector<T>(selector)!;
  const crates = [...line.querySelectorAll<HTMLElement>("[data-crate]")];
  const sheets = [...line.querySelectorAll<HTMLElement>("[data-sheet]")];
  const rows = [...document.querySelectorAll<HTMLButtonElement>("[data-open-crate]")];
  const dog = line.querySelector<HTMLElement>(".dog [data-mood]")!;
  const button = one<HTMLButtonElement>("[data-line-run]");
  const total = crates.length;
  let at = 0;
  /** Where it's heading. Picking twice in a row goes two crates on. */
  let goal = 0;
  /** Waits for the scroll to stop pushing. */
  let pushed = 0;
  let turn = 0;
  let running = !calm.matches;
  let inView = false;
  let held = false;

  const wrap = (n: number) => ((n % total) + total) % total;
  /** The short way round from a to b. */
  const way = (from: number, to: number) => wrap(to - from + total / 2) - total / 2;

  function place(position: number) {
    crates.forEach((crate, i) => crate.style.setProperty("--x", `${(way(position, i) * PITCH).toFixed(1)}px`));
    one("[data-tread]").style.setProperty("--moved", `${(-position * PITCH).toFixed(1)}px`);
  }

  function show(n: number) {
    for (const list of [crates, sheets]) list.forEach((el, i) => el.classList.toggle("here", i === n));
    rows.forEach((row, i) => (i === n ? row.setAttribute("aria-current", "true") : row.removeAttribute("aria-current")));
  }

  async function go(to: number) {
    clearTimeout(pushed);
    const mine = (turn += 1);
    const from = at;
    goal = wrap(to);
    const distance = way(from, goal);
    line!.classList.add("moving");
    dog.dataset.mood = "waiting";
    await run(Math.min(1700, 750 + Math.abs(distance) * 110), (t) => {
      if (mine === turn) place((at = from + distance * t));
    });
    if (mine !== turn) return;
    at = goal;
    place(at);
    show(at);
    line!.classList.remove("moving");
    dog.dataset.mood = "sniffing";
  }

  function setRunning(on: boolean) {
    running = on;
    button.textContent = (on ? button.dataset.stop : button.dataset.start) ?? "";
  }

  /** You picked one, so the belt waits for you from here on. */
  function pick(to: number) {
    setRunning(false);
    one("[data-sheets]").setAttribute("aria-live", "polite");
    return go(to);
  }

  async function keepGoing() {
    for (;;) {
      await wait(REST);
      if (running && inView && !held && !line!.classList.contains("moving") && !document.hidden) await go(at + 1);
    }
  }

  crates.forEach((crate, i) => crate.addEventListener("click", () => void pick(i)));
  one("[data-line-back]").addEventListener("click", () => void pick(goal - 1));
  one("[data-line-next]").addEventListener("click", () => void pick(goal + 1));
  button.addEventListener("click", () => {
    setRunning(!running);
    // Your mouse is still on the button, and that shouldn't hold the belt you just started.
    held = false;
    if (running) void go(goal + 1);
  });
  rows.forEach((row, i) =>
    row.addEventListener("click", () => {
      const top = scrollFor(line, 0.5);
      sent = Date.now();
      if (top === undefined) line.scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" });
      else scrollTo({ top, behavior: "smooth" });
      void pick(i);
    }),
  );
  // While this part of the page holds still, scrolling pushes the belt.
  // Counted from where it starts to hold, because the page above can still get longer while it loads.
  const inHold = () => {
    const start = scrollFor(line, 0) ?? 0;
    return Math.min((scrollFor(line, 1) ?? 0) - start, Math.max(0, scrollY - start));
  };
  let lastY = inHold();
  let sent = 0;
  const letGo = () => void go(Math.round(at));
  if (!calm.matches)
    addEventListener(
      "scroll",
      () => {
        // Only what you scroll while it holds counts, so jumping past it doesn't send the crates flying.
        const now = inHold();
        const moved = now - lastY;
        lastY = now;
        // Not when a case on the list sent you here. Then the belt already knows where to go.
        if (Date.now() - sent < 1400 || !moved) return;
        turn += 1;
        at += moved / PUSH;
        line.classList.add("moving");
        place(at);
        clearTimeout(pushed);
        pushed = window.setTimeout(letGo, 130);
      },
      { passive: true },
    );

  // Nobody likes a page that turns while they're reading it.
  const sheet = one(".sheet");
  sheet.addEventListener("pointerenter", () => (held = true));
  sheet.addEventListener("pointerleave", () => (held = false));
  new IntersectionObserver(([seen]) => (inView = seen?.isIntersecting ?? false), { threshold: 0.3 }).observe(line);

  line.classList.add("rolling");
  place(0);
  show(0);
  one("[data-line-controls]").hidden = false;
  if (calm.matches) button.hidden = true;
  else void keepGoing();
}
