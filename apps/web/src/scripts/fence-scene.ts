// Case 14: the shop is on one side of the fence, and its database on the other.
import { replay } from "../lib/dom";
import { run, wait, walker, type Scene } from "./motion";

export function fenceScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const wireIn = one<SVGPathElement>("[data-wire=in]");
  const between = one<SVGPathElement>("[data-cable]");
  const through = one<SVGPathElement>("[data-through]");
  const back = one("[data-back]");
  const visitor = one("[data-visitor]");
  const walk = walker(visitor);
  let busy = false;

  between.setAttribute("d", "M410 190C440 236 500 240 538 210");
  one("[data-plug]").setAttribute("visibility", "hidden");
  /** How far the back network reaches: 0 is only the database, 1 is the shop too. */
  const reach = (t: number) => {
    back.setAttribute("d", `M876 266H760v9H${760 - 222 * t}v9H876z`);
  };
  reach(0);
  scene.dataset.screen = "idle";

  return {
    set(fixed) {
      reach(fixed ? 1 : 0);
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    async fix() {
      reach(0);
      await wait(300);
      await run(900, reach);
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      scene.dataset.screen = "idle";
      visitor.classList.remove("sad");
      visitor.classList.add("out");
      await walk(wireIn, 600);
      await wait(200);
      await walk(between, 550);
      await wait(200);
      if (fixed) {
        await walk(through, 350);
        replay(scene, "asked");
        await wait(400);
        await walk(through, 300, true);
      } else {
        // As far as the fence, and no further.
        visitor.setAttribute("transform", "translate(714 196)");
        replay(scene, "bump");
        visitor.classList.add("sad");
        await wait(650);
      }
      await walk(between, 450, true);
      await walk(wireIn, 500, true);
      visitor.classList.remove("out");
      scene.dataset.screen = fixed ? "ok" : "error";
      busy = false;
      return true;
    },
  };
}
