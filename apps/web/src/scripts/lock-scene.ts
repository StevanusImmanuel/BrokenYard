// Case 18: the shop has a new key, and the lock on the database decides.
import { replay } from "../lib/dom";
import { run, wait, type Scene } from "./motion";

/** The keyhole. The key comes in from the left, with its teeth first. */
const HOLE = { x: 770, y: 210 };

export function lockScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const key = one("[data-key]");
  const cable = one<SVGPathElement>("[data-cable]");
  let busy = false;

  cable.setAttribute("d", "M608 192C646 242 678 246 734 196");
  one("[data-plug]").setAttribute("visibility", "hidden");
  const put = (x: number, y: number, turn = 0) => key.setAttribute("transform", `translate(${x} ${y}) rotate(${turn})`);
  const carry = (t: number) => {
    const { x, y } = cable.getPointAtLength(cable.getTotalLength() * Math.min(1, t));
    put(x + (HOLE.x - 734) * t, y - 8 + (HOLE.y - 188) * t);
  };

  function set(fixed: boolean) {
    scene.classList.toggle("opened", fixed);
    if (fixed) put(HOLE.x, HOLE.y);
    else carry(0);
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
      await wait(200);
      await run(900, carry);
      await wait(150);
      if (fixed) {
        await run(250, (t) => put(HOLE.x, HOLE.y, 8 * Math.sin(Math.PI * t)));
        scene.classList.add("opened");
        await wait(350);
        replay(scene, "asked");
        scene.dataset.screen = "ok";
      } else {
        for (let i = 0; i < 2; i += 1) {
          replay(scene, "bump");
          await run(400, (t) => put(HOLE.x, HOLE.y, 9 * Math.sin(Math.PI * 2 * t)));
          await wait(200);
        }
        scene.dataset.screen = "error";
        await run(700, (t) => carry(1 - t));
      }
      await wait(300);
      busy = false;
      return true;
    },
  };
}
