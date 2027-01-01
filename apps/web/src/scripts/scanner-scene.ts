// Case 16: the scanner shows what's in the image, and so can anyone who has it.
import { run, wait, type Scene } from "./motion";

const START = 140;
const INSIDE = 430;
const END = 584;
const GROUND = 238;

export function scannerScene(scene: HTMLElement): Scene {
  const crate = scene.querySelector("[data-crate]")!;
  const beam = scene.querySelector("[data-beam]")!;
  const key = scene.querySelector("[data-key]")!;
  const line = scene.querySelector<SVGPathElement>("[data-key-line]")!;
  let busy = false;
  const put = (x: number) => crate.setAttribute("transform", `translate(${x} ${GROUND})`);
  const move = (from: number, to: number, ms: number) => run(ms, (t) => put(from + (to - from) * t));
  /** The key goes to the shop by itself, along the line. */
  const hand = (t: number) => {
    const { x, y } = line.getPointAtLength(line.getTotalLength() * t);
    key.setAttribute("transform", `translate(${x} ${y}) scale(0.8)`);
  };

  function set(fixed: boolean) {
    scene.classList.remove("seen", "failed", "passed");
    put(fixed ? END : START);
    hand(fixed ? 1 : 0);
    scene.classList.toggle("passed", fixed);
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
      await wait(200);
      await move(START, INSIDE, 900);
      scene.classList.add("seen");
      await run(900, (t) => beam.setAttribute("transform", `translate(${Math.sin(t * Math.PI * 2) * 54} 0)`));
      if (fixed) {
        scene.classList.remove("seen");
        scene.classList.add("passed");
        await move(INSIDE, END, 600);
        await run(700, hand);
      } else {
        scene.classList.add("failed");
        await wait(1400);
      }
      scene.dataset.screen = fixed ? "ok" : "error";
      await wait(250);
      busy = false;
      return true;
    },
  };
}
