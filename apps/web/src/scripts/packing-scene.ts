// Case 12: the whole image goes to the server every time, and it's mostly things nobody needs there.
import { run, wait, type Scene } from "./motion";

const START = 330;
const END = 596;
const GROUND = 238;

export function packingScene(scene: HTMLElement): Scene {
  const crate = scene.querySelector("[data-crate]")!;
  let busy = false;
  const put = (x: number, wobble = 0) => crate.setAttribute("transform", `translate(${x} ${GROUND}) rotate(${wobble})`);

  function set(fixed: boolean) {
    put(fixed ? END : START);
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
      await wait(250);
      if (fixed) await run(650, (t) => put(START + (END - START) * t));
      // It takes a push, and another one.
      else for (const [from, to] of [[0, 0.2], [0.2, 0.45], [0.45, 0.7], [0.7, 1]] as const) {
        await run(620, (t) => put(START + (END - START) * (from + (to - from) * t), -1.4 * Math.sin(Math.PI * t)));
        await wait(200);
      }
      scene.dataset.screen = "ok";
      await wait(300);
      busy = false;
      return true;
    },
  };
}
