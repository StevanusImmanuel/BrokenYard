// Case 13: the report fills up the shop's memory, and there isn't enough of it.
import { replay } from "../lib/dom";
import { run, wait, walker, type Scene } from "./motion";

/** How high it stands in the tank, out of the big one. The small one is full at 0.44. */
const QUIET = 0.16;
const SMALL = 0.46;
const REPORT = 0.78;

export function reportScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const wireIn = one<SVGPathElement>("[data-wire=in]");
  const full = one<SVGElement>("[data-full]");
  const visitor = one("[data-visitor]");
  const walk = walker(visitor);
  let busy = false;
  const fill = (level: number) => full.style.setProperty("--level", String(level));

  one("[data-cable]").setAttribute("d", "M608 192C646 242 678 246 722 196");
  one("[data-plug]").setAttribute("transform", "translate(740 196)");

  function set(fixed: boolean) {
    scene.classList.remove("out");
    fill(QUIET);
    scene.dataset.screen = fixed ? "ok" : "idle";
  }
  set(false);

  return {
    set,
    async fix() {
      set(false);
      await wait(500);
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      set(false);
      visitor.classList.remove("sad");
      visitor.classList.add("out");
      await walk(wireIn, 700);
      replay(scene, "asked");
      await run(1500, (t) => fill(QUIET + ((fixed ? REPORT : SMALL) - QUIET) * t));
      if (fixed) {
        await wait(350);
        scene.dataset.screen = "ok";
        void run(700, (t) => fill(REPORT + (QUIET - REPORT) * t));
      } else {
        scene.classList.add("out");
        visitor.classList.add("sad");
        await wait(500);
        scene.dataset.screen = "error";
      }
      await walk(wireIn, 600, true);
      visitor.classList.remove("out");
      busy = false;
      return true;
    },
  };
}
