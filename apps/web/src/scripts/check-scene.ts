// The check on the front page: it runs, finds the loose cable, and you plug it back in.
import { replay } from "../lib/dom";
import { run, wait } from "./motion";

const scene = document.querySelector<HTMLElement>("[data-check]");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

if (scene) {
  const all = <T extends Element>(selector: string, inside: Element = scene) => [...inside.querySelectorAll<T>(selector)];
  const one = <T extends Element>(selector: string, inside: Element = scene) => inside.querySelector<T>(selector)!;
  const units = all<HTMLElement>("[data-unit]");
  const go = one<HTMLButtonElement>("[data-check-go]");
  const tip = one<HTMLElement>("[data-check-tip]");
  const dog = one<HTMLElement>(".dog [data-mood]");
  const command = one("[data-command]").textContent ?? "";
  type Phase = "before" | "after";
  /** Goes up with everything you start, so whatever was still playing stops. */
  let turn = 0;
  let touched = false;

  /** 0 lies on the floor, 1 is in its socket. */
  function plug(t: number) {
    const x = 352 - 64 * t;
    const y = 478 - 196 * t;
    for (const cable of all("[data-check-cable]")) cable.setAttribute("d", `M276 184C${392 - 40 * t} ${196 + 6 * t} ${392 - 34 * t} ${y - 60 + 40 * t} ${x + 14} ${y}`);
    one("[data-check-plug]").setAttribute("transform", `translate(${x} ${y}) rotate(${-58 * (1 - t)})`);
  }

  async function check(phase: Phase) {
    const mine = (turn += 1);
    const stopped = () => mine !== turn;
    const screen = one(`[data-run=${phase}]`);
    const typed = one("[data-command]", screen);
    scene!.dataset.phase = phase;
    one("[data-check-state]").textContent = one("h3", screen).textContent;
    go.disabled = true;
    dog.dataset.mood = "sniffing";
    for (const unit of units) unit.dataset.state = "idle";
    for (const el of all("[data-line], [data-result], [data-ticket]", screen)) el.classList.remove("in");
    screen.classList.add("typing");
    if (!calm.matches) for (let i = 2; i <= command.length; i += 1) {
      typed.textContent = command.slice(0, i);
      await wait(48);
      if (stopped()) return void (typed.textContent = command);
    }
    await wait(250);
    screen.classList.remove("typing");
    for (const [i, line] of all<HTMLElement>("[data-line]", screen).entries()) {
      if (stopped()) return;
      // After a step that fails, the rest doesn't get a turn.
      if (line.dataset.line !== "waiting") {
        units[i]!.dataset.state = "checking";
        await wait(620);
        if (stopped()) return;
      }
      units[i]!.dataset.state = line.dataset.line;
      line.classList.add("in");
      await wait(320);
    }
    if (stopped()) return;
    for (const el of all("[data-result], [data-ticket]", screen)) el.classList.add("in");
    dog.dataset.mood = phase === "after" ? "happy" : "puzzled";
    go.textContent = (phase === "before" ? go.dataset.fix : go.dataset.break) ?? "";
    tip.textContent = (phase === "before" ? tip.dataset.fix : tip.dataset.break) ?? "";
    go.disabled = false;
    if (phase === "before" && !touched) {
      // Nobody has to do anything to see how it ends.
      await wait(5000);
      if (!stopped() && !touched) void fix();
    }
  }

  async function fix() {
    const mine = (turn += 1);
    go.disabled = true;
    await run(900, plug);
    if (mine !== turn) return;
    replay(scene!, "joined");
    await wait(450);
    if (mine === turn) void check("after");
  }

  go.addEventListener("click", () => {
    touched = true;
    if (scene.dataset.phase === "before") return void fix();
    plug(0);
    void check("before");
  });

  plug(0);
  scene.classList.add("live");
  scene.dataset.phase = "before";
  one<HTMLElement>("[data-check-controls]").hidden = false;
  if (calm.matches) {
    touched = true;
    void check("before");
  } else {
    new IntersectionObserver(
      ([seen], watcher) => {
        if (!seen?.isIntersecting) return;
        watcher.disconnect();
        void check("before");
      },
      { threshold: 0.35 },
    ).observe(scene);
  }
}
