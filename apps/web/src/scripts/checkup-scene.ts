// Case 15: someone comes by to check on the shop, and Nginx waits for the verdict.
import { run, wait, type Scene } from "./motion";

const FROM = 470;
const DOOR = 630;
const GROUND = 244;

export function checkupScene(scene: HTMLElement): Scene {
  const worker = scene.querySelector("[data-worker]")!;
  let busy = false;

  scene.querySelector("[data-cable]")!.setAttribute("d", "M410 190C440 236 500 240 538 210");
  scene.querySelector("[data-plug]")!.setAttribute("visibility", "hidden");
  const walk = (from: number, to: number) => run(800, (t) => worker.setAttribute("transform", `translate(${from + (to - from) * t} ${GROUND - Math.abs(Math.sin(t * Math.PI * 4)) * 6})`));

  function set(fixed: boolean) {
    scene.classList.remove("failed");
    scene.classList.toggle("passed", fixed);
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
      worker.classList.remove("lost");
      worker.classList.add("out");
      await walk(FROM, DOOR);
      await wait(350);
      worker.classList.toggle("lost", !fixed);
      await wait(fixed ? 300 : 800);
      scene.classList.add(fixed ? "passed" : "failed");
      await wait(450);
      scene.dataset.screen = fixed ? "ok" : "error";
      await walk(DOOR, FROM);
      worker.classList.remove("out", "lost");
      busy = false;
      return true;
    },
  };
}
