// Case 09: the folder from the laptop slides in front of what was already on the shelf.
import { replay } from "../lib/dom";
import { run, wait, type Scene } from "./motion";

const AT_HOME = [139, 246, 0.42] as const;
const IN_FRONT = [506, 200, 1] as const;

export function coverScene(scene: HTMLElement): Scene {
  const folder = scene.querySelector("[data-folder]")!;
  let where = 0;
  let busy = false;

  scene.querySelector("[data-cable]")!.setAttribute("d", "M608 192C646 242 678 246 722 196");
  scene.querySelector("[data-plug]")!.setAttribute("transform", "translate(740 196)");

  /** 0 is on the laptop's crate, 1 is over the whole front of the shop. */
  function put(t: number) {
    where = t;
    const between = (i: 0 | 1 | 2) => AT_HOME[i] + (IN_FRONT[i] - AT_HOME[i]) * t;
    folder.setAttribute("transform", `translate(${between(0)} ${between(1) - 60 * Math.sin(Math.PI * t)}) scale(${between(2)})`);
  }
  const move = (to: number, ms: number) => {
    const from = where;
    return run(ms, (t) => put(from + (to - from) * t));
  };
  put(0);
  scene.dataset.screen = "idle";

  return {
    set(fixed) {
      put(0);
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    async fix() {
      put(1);
      await wait(300);
      await move(0, 900);
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      if (where > 0) await move(0, 500);
      scene.dataset.screen = "idle";
      await wait(250);
      if (fixed) {
        replay(scene, "asked");
        await wait(500);
      } else {
        await move(1, 900);
        await wait(350);
      }
      scene.dataset.screen = fixed ? "ok" : "error";
      busy = false;
      return true;
    },
  };
}
