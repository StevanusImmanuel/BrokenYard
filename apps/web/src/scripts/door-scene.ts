// Case 04: everything inside works, but the door doesn't open for anyone outside.
import { replay } from "../lib/dom";
import { wait, walker, type Scene } from "./motion";

export function doorScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const wireIn = one<SVGPathElement>("[data-wire=in]");
  const cable = one<SVGPathElement>("[data-cable]");
  const visitor = one("[data-visitor]");
  const walk = walker(visitor);
  let busy = false;

  cable.setAttribute("d", "M608 192C646 242 678 246 722 196");
  one("[data-plug]").setAttribute("transform", "translate(740 196)");
  scene.dataset.screen = "idle";

  return {
    set(fixed) {
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    // The shutter goes up by itself, in the styles.
    async fix() {
      await wait(900);
      replay(scene, "joined");
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      scene.dataset.screen = "idle";
      visitor.classList.remove("sad");
      visitor.classList.add("out");
      await walk(wireIn, 900);
      if (fixed) {
        // Through the shop, and out the back to the database.
        visitor.classList.remove("out");
        await wait(220);
        visitor.classList.add("out");
        await walk(cable, 500);
        replay(scene, "asked");
        await wait(360);
        await walk(cable, 420, true);
        visitor.classList.remove("out");
        await wait(220);
        visitor.classList.add("out");
      } else {
        replay(scene, "bump");
        visitor.classList.add("sad");
        await wait(620);
      }
      await walk(wireIn, 700, true);
      visitor.classList.remove("out");
      scene.dataset.screen = fixed ? "ok" : "error";
      busy = false;
      return true;
    },
  };
}
