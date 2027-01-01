// Case 07: the shop is taken away and comes back, and it's still the one from before.
import { run, wait, type Scene } from "./motion";

const OUT_OF_SIGHT = -330;
const PINNED = [315, 126] as const;
const SHOP = [474, 170] as const;

export function rebuildScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const shop = one("[data-shop]");
  const hook = one("[data-hook]");
  const sheet = one<SVGGElement>("[data-sheet]");
  const line = [one<SVGElement>("[data-cable]"), one<SVGElement>("[data-plug]")];
  const versions = [...scene.querySelectorAll("[data-version]")];
  let busy = false;

  line[0]!.setAttribute("d", "M608 192C646 242 678 246 722 196");
  line[1]!.setAttribute("transform", "translate(740 196)");

  const lift = (y: number) => shop.setAttribute("transform", `translate(0 ${y})`);
  const reach = (y: number) => hook.setAttribute("transform", `translate(0 ${y})`);
  const connect = (on: boolean) => line.forEach((el) => (el.style.visibility = on ? "visible" : "hidden"));
  /** 0 is pinned to the post, 1 is inside the shop. */
  const fly = (t: number) => sheet.setAttribute("transform", `translate(${PINNED[0] + (SHOP[0] - PINNED[0]) * t} ${PINNED[1] + (SHOP[1] - PINNED[1]) * t - 60 * Math.sin(Math.PI * t)})`);

  function set(fixed: boolean) {
    lift(0);
    fly(0);
    connect(true);
    for (const el of versions) el.textContent = fixed ? "1.1" : "1.0";
    scene.dataset.screen = "page";
  }
  set(false);

  return {
    set,
    async fix() {
      // The new code goes in, and that's a new version.
      set(false);
      await wait(400);
      await run(800, fly);
      set(true);
    },
    async play() {
      if (busy) return false;
      busy = true;
      hook.classList.add("out");
      await run(480, (t) => reach(OUT_OF_SIGHT * (1 - t)));
      await wait(140);
      connect(false);
      scene.dataset.screen = "idle";
      const both = (y: number) => {
        lift(y);
        reach(y);
      };
      await run(760, (t) => both(OUT_OF_SIGHT * t));
      await wait(260);
      await run(760, (t) => both(OUT_OF_SIGHT * (1 - t)));
      connect(true);
      await wait(160);
      scene.dataset.screen = "page";
      await run(420, (t) => reach(OUT_OF_SIGHT * t));
      hook.classList.remove("out");
      busy = false;
      return true;
    },
  };
}
