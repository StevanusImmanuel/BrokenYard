// The clock on a case page. The API keeps the time, and this shows it ticking.
import type { Clock } from "contract";
import en from "../i18n/en.json";
import { setClock } from "../lib/api";
import { clockFace, duration } from "../lib/bench";
import { replay } from "../lib/dom";

const t = en.casePage.clock;

export function caseClock(box: HTMLElement, id: string) {
  const one = <T extends Element>(selector: string) => box.querySelector<T>(selector)!;
  const button = one<HTMLButtonElement>("[data-clock-button]");
  const digits = one<HTMLElement>("[data-digits]");
  const failed = one<HTMLElement>("[data-clock-failed]");
  let clock: Clock = { ms: 0, isRunning: false };
  let since = Date.now();
  let timer: ReturnType<typeof setInterval> | undefined;

  const now = () => clock.ms + (clock.isRunning ? Date.now() - since : 0);

  function tick() {
    const ms = now();
    const seconds = Math.floor(ms / 1000);
    const text = clockFace(ms);
    // Only the digits that changed flip over.
    if (digits.childElementCount !== text.length) digits.replaceChildren(...[...text].map(() => document.createElement("span")));
    [...text].forEach((digit, i) => {
      const el = digits.children[i] as HTMLElement;
      if (el.textContent === digit) return;
      el.textContent = digit;
      replay(el, "flip");
    });
    one<SVGElement>("[data-hand=seconds]").style.transform = `rotate(${seconds * 6}deg)`;
    one<SVGElement>("[data-hand=minutes]").style.transform = `rotate(${seconds / 10}deg)`;
  }

  function set(next: Clock) {
    clock = next;
    since = Date.now();
    clearInterval(timer);
    if (clock.isRunning) timer = setInterval(tick, 1000);
    const run = clock.isRunning ? "running" : clock.ms ? "paused" : "ready";
    box.dataset.run = run;
    one("[data-clock-says]").textContent = t[run];
    // Read out when it starts or stops. Every second would be too much.
    one("[data-spoken]").textContent = duration(clock.ms);
    button.textContent = { running: t.pause, paused: t.resume, ready: t.start }[run];
    tick();
  }

  async function run(isRunning: boolean) {
    if (clock.isRunning === isRunning || button.getAttribute("aria-disabled") === "true") return;
    const before = { ms: now(), isRunning: clock.isRunning };
    failed.textContent = "";
    // Shows it right away, and takes it back if it didn't work.
    set({ ms: before.ms, isRunning });
    replay(box, "ring");
    button.setAttribute("aria-disabled", "true");
    try {
      set(await setClock(id, isRunning));
    } catch {
      set(before);
      failed.textContent = t.failed;
    }
    button.removeAttribute("aria-disabled");
  }
  button.addEventListener("click", () => void run(!clock.isRunning));

  return {
    set,
    /** Starts it the first time. A clock you paused stays paused. */
    begin: () => (now() === 0 ? run(true) : Promise.resolve()),
    show: (on: boolean) => {
      box.hidden = !on;
      if (!on) clearInterval(timer);
    },
  };
}
