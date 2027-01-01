// The check on the front page. Your scroll runs it, plugs the loose cable in, and runs it again.
import { between, ease, playWithScroll, scrollFor } from "./pins";

const scene = document.querySelector<HTMLElement>("[data-check]");
/** Where the first run has said all it has to say, and where it's all over. */
const STUCK = 0.38;
const FIXED = 0.96;

if (scene) {
  const all = <T extends Element>(selector: string, inside: Element = scene) => [...inside.querySelectorAll<T>(selector)];
  const one = <T extends Element>(selector: string, inside: Element = scene) => inside.querySelector<T>(selector)!;
  const units = all<HTMLElement>("[data-unit]");
  const go = one<HTMLButtonElement>("[data-check-go]");
  const tip = one<HTMLElement>("[data-check-tip]");
  const dog = one<HTMLElement>(".dog [data-mood]");
  const command = one("[data-command]").textContent ?? "";
  let isFixed = false;

  /** 0 lies on the floor, 1 is in its socket. */
  function plug(t: number) {
    const x = 352 - 64 * t;
    const y = 478 - 196 * t;
    for (const cable of all("[data-check-cable]")) cable.setAttribute("d", `M276 184C${392 - 40 * t} ${196 + 6 * t} ${392 - 34 * t} ${y - 60 + 40 * t} ${x + 14} ${y}`);
    one("[data-check-plug]").setAttribute("transform", `translate(${x} ${y}) rotate(${-58 * (1 - t)})`);
  }

  /** One run of the check, from the first letter you type to the last line. */
  function play(phase: "before" | "after", t: number) {
    const screen = one(`[data-run=${phase}]`);
    const typed = Math.max(2, Math.round(between(t, 0, 0.26) * command.length));
    one("[data-command]", screen).textContent = command.slice(0, typed);
    screen.classList.toggle("typing", t < 0.3);
    for (const [i, line] of all<HTMLElement>("[data-line]", screen).entries()) {
      const done = t >= 0.42 + i * 0.19;
      line.classList.toggle("in", done);
      // After a step that fails, the rest doesn't get a turn.
      const isBusy = t >= 0.3 + i * 0.19 && line.dataset.line !== "waiting";
      units[i]!.dataset.state = done ? line.dataset.line : isBusy ? "checking" : "idle";
    }
    for (const el of all("[data-result], [data-ticket]", screen)) el.classList.toggle("in", t >= 0.97);
  }

  function show(p: number) {
    const phase = p < 0.64 ? "before" : "after";
    scene!.dataset.phase = phase;
    one("[data-check-state]").textContent = one(`[data-run=${phase}] h3`).textContent;
    plug(ease(between(p, 0.44, 0.6)));
    scene!.classList.toggle("joined", p >= 0.6);
    play(phase, phase === "before" ? between(p, 0.03, 0.34) : between(p, 0.66, 0.92));
    const mood = p >= 0.92 ? "happy" : p >= 0.34 && p < 0.64 ? "puzzled" : "sniffing";
    if (dog.dataset.mood !== mood) dog.dataset.mood = mood;
    isFixed = p >= 0.6;
    const next = isFixed ? "break" : "fix";
    go.textContent = go.dataset[next] ?? "";
    tip.textContent = tip.dataset[next] ?? "";
  }

  scene.classList.add("live");
  one<HTMLElement>("[data-check-controls]").hidden = false;
  const follows = playWithScroll(scene, show);
  if (!follows) show(STUCK);
  go.addEventListener("click", () => {
    const p = isFixed ? STUCK : FIXED;
    const top = scrollFor(scene, p);
    if (top === undefined) show(p);
    else scrollTo({ top, behavior: "smooth" });
  });
}
