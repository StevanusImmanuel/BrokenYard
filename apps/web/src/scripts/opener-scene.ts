// Case 11: someone wants to go through the list before the shop opens, and gets stuck on it.
import { run, wait, type Scene } from "./motion";

const DOOR = 553;
const POST = 352;
const GROUND = 244;

export function openerScene(scene: HTMLElement): Scene {
  const worker = scene.querySelector("[data-worker]")!;
  let busy = false;

  scene.querySelector("[data-cable]")!.setAttribute("d", "M608 192C646 242 678 246 722 196");
  scene.querySelector("[data-plug]")!.setAttribute("transform", "translate(740 196)");
  scene.dataset.screen = "idle";

  /** Little steps, from one spot to the other. */
  const walk = (from: number, to: number, ms: number) => run(ms, (t) => worker.setAttribute("transform", `translate(${from + (to - from) * t} ${GROUND - Math.abs(Math.sin(t * Math.PI * 5)) * 6})`));

  return {
    set(fixed) {
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    async fix() {
      await wait(600);
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      scene.dataset.screen = "idle";
      worker.classList.remove("lost");
      worker.classList.add("out");
      await walk(DOOR, POST, 950);
      await wait(350);
      worker.classList.toggle("lost", !fixed);
      await wait(fixed ? 250 : 900);
      await walk(POST, DOOR, 900);
      worker.classList.remove("out", "lost");
      scene.dataset.screen = fixed ? "ok" : "error";
      busy = false;
      return true;
    },
  };
}
