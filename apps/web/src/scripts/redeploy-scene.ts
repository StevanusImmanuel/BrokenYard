// Case 02: a hook takes the database away and brings a new one. What's inside goes with it.
import { run, wait, type Scene } from "./motion";

const DRUM = [[796, 138], [822, 142], [846, 137]] as const;
const SHELF = [[910, 211], [940, 211], [970, 211]] as const;
const OUT_OF_SIGHT = -330;

export function redeployScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const drum = one("[data-drum]");
  const hook = one("[data-hook]");
  const goods = [...scene.querySelectorAll<SVGGElement>("[data-good]")];
  let busy = false;

  one("[data-cable]").setAttribute("d", "M608 192C646 242 678 246 722 196");
  one("[data-plug]").setAttribute("transform", "translate(740 196)");

  const place = (good: SVGGElement, x: number, y: number) => good.setAttribute("transform", `translate(${x} ${y})`);
  const putAway = (spots: typeof DRUM | typeof SHELF, lift = 0) => goods.forEach((good, i) => place(good, spots[i]![0], spots[i]![1] + lift));
  const lift = (y: number) => drum.setAttribute("transform", `translate(0 ${y})`);
  const reach = (y: number) => hook.setAttribute("transform", `translate(0 ${y})`);
  const show = (on: boolean) => goods.forEach((good) => (good.style.visibility = on ? "visible" : "hidden"));

  function set(fixed: boolean) {
    lift(0);
    show(true);
    putAway(fixed ? SHELF : DRUM);
    scene.dataset.screen = "ok";
  }
  set(false);

  return {
    set,
    async fix() {
      // They may have just watched it lose everything.
      set(false);
      // The boxes hop over to the shelf, one after the other.
      await Promise.all(
        goods.map(async (good, i) => {
          await wait(500 + i * 160);
          const [fromX, fromY] = DRUM[i]!;
          const [toX, toY] = SHELF[i]!;
          await run(600, (t) => place(good, fromX + (toX - fromX) * t, fromY + (toY - fromY) * t - 90 * Math.sin(Math.PI * t)));
        }),
      );
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      if (!fixed && scene.dataset.screen === "gone") {
        // The team adds them once more.
        show(true);
        await run(420, (t) => putAway(DRUM, -150 * (1 - t)));
        scene.dataset.screen = "ok";
        await wait(350);
      }
      hook.classList.add("out");
      await run(480, (t) => reach(OUT_OF_SIGHT * (1 - t)));
      await wait(140);
      const both = (y: number) => {
        lift(y);
        reach(y);
      };
      await run(760, (t) => {
        both(OUT_OF_SIGHT * t);
        if (!fixed) putAway(DRUM, OUT_OF_SIGHT * t);
      });
      if (!fixed) show(false);
      await wait(200);
      await run(760, (t) => both(OUT_OF_SIGHT * (1 - t)));
      await wait(120);
      scene.dataset.screen = fixed ? "ok" : "gone";
      await run(420, (t) => reach(OUT_OF_SIGHT * t));
      hook.classList.remove("out");
      busy = false;
      return true;
    },
  };
}
