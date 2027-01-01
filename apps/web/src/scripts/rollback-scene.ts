// Case 19: the shop runs whatever it's told to. "latest" is not the same as "the one that works".
import { run, wait, walker, type Scene } from "./motion";

export function rollbackScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const old = one<SVGElement>("[data-release=old]");
  const bad = one<SVGElement>("[data-release=bad]");
  const runs = one("[data-runs]");
  const wireIn = one<SVGPathElement>("[data-wire=in]");
  const visitor = one("[data-visitor]");
  const walk = walker(visitor);
  let busy = false;

  one("[data-cable]").setAttribute("d", "M608 192C646 242 678 246 722 196");
  one("[data-plug]").setAttribute("transform", "translate(740 196)");

  function set(fixed: boolean) {
    for (const crate of [old, bad]) crate.removeAttribute("transform");
    runs.textContent = fixed ? "1.4" : "1.5";
    scene.dataset.screen = fixed ? "ok" : "idle";
  }
  set(false);

  return {
    set,
    async fix() {
      set(false);
      await wait(600);
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      set(false);
      runs.textContent = "";
      visitor.classList.remove("sad");
      const crate = fixed ? old : bad;
      await wait(250);
      // Over to the shop's door, and back to its place: the image itself stays where it is.
      await run(800, (t) => crate.setAttribute("transform", `translate(${92 * t} 0)`));
      runs.textContent = fixed ? "1.4" : "1.5";
      await wait(250);
      await run(500, (t) => crate.setAttribute("transform", `translate(${92 * (1 - t)} 0)`));
      visitor.classList.add("out");
      await walk(wireIn, 700);
      await wait(300);
      visitor.classList.toggle("sad", !fixed);
      scene.dataset.screen = fixed ? "ok" : "error";
      await walk(wireIn, 700, true);
      visitor.classList.remove("out");
      busy = false;
      return true;
    },
  };
}
