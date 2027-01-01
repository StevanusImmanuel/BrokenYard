// Case 17: closing time. Whether the last order makes it depends on who hears the bell.
import { replay } from "../lib/dom";
import { run, wait, type Scene } from "./motion";

const DOOR = 385;
const GROUND = 244;
const COUNTER = 594;

export function closingScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const doorman = one("[data-worker]");
  const order = one("[data-order]");
  const cable = one<SVGPathElement>("[data-cable]");
  let busy = false;

  cable.setAttribute("d", "M608 192C646 242 678 246 722 196");
  one("[data-plug]").setAttribute("transform", "translate(740 196)");
  doorman.setAttribute("transform", `translate(${DOOR} ${GROUND})`);
  const put = (x: number, y: number, turn = 0) => order.setAttribute("transform", `translate(${x} ${y}) rotate(${turn})`);

  function set(fixed: boolean) {
    scene.classList.remove("out", "rung");
    order.classList.remove("out");
    doorman.classList.add("out");
    doorman.classList.remove("lost");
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
      put(COUNTER, 190);
      order.classList.add("out");
      await wait(500);
      replay(scene, "rung");
      await wait(900);
      scene.classList.remove("rung");
      if (fixed) {
        const length = cable.getTotalLength();
        await run(900, (t) => {
          const { x, y } = cable.getPointAtLength(length * t);
          put(x, y - 4);
        });
        order.classList.remove("out");
        replay(scene, "asked");
        await wait(500);
        scene.classList.add("out");
        scene.dataset.screen = "ok";
      } else {
        doorman.classList.add("lost");
        await wait(1500);
        scene.classList.add("out");
        scene.dataset.screen = "error";
        await run(450, (t) => put(COUNTER + 36 * t, 190 + 70 * t * t, 100 * t));
      }
      await wait(600);
      busy = false;
      return true;
    },
  };
}
