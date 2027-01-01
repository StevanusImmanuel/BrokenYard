// Case 05: two plugs, and both of them want the same socket.
import { replay } from "../lib/dom";
import { run, wait, type Scene } from "./motion";

const ON_THE_GROUND = [660, 250] as const;
const TAKEN = [508, 240] as const;
const FREE = [578, 240] as const;

export function portsScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const cable = one("[data-cable-2]");
  const plug = one("[data-plug-2]");
  let at: readonly [number, number] = ON_THE_GROUND;
  let busy = false;

  one("[data-cable]").setAttribute("d", "M228 192C290 200 330 262 412 240");
  one("[data-plug]").setAttribute("transform", "translate(430 240)");

  function put(x: number, y: number) {
    at = [x, y];
    cable.setAttribute("d", `M704 216C690 250 ${x + 70} ${y + 20} ${x + 18} ${y}`);
    // The other way around, because it comes from the right.
    plug.setAttribute("transform", `translate(${x} ${y}) scale(-1 1)`);
  }
  /** Over there in a small arc. */
  const move = ([toX, toY]: readonly [number, number], ms: number, height = 0) => {
    const [fromX, fromY] = at;
    return run(ms, (t) => put(fromX + (toX - fromX) * t, fromY + (toY - fromY) * t - height * Math.sin(Math.PI * t)));
  };
  function set(fixed: boolean) {
    const [x, y] = fixed ? FREE : ON_THE_GROUND;
    put(x, y);
    scene.dataset.screen = fixed ? "both" : "half";
  }
  set(false);

  return {
    set,
    async fix() {
      set(false);
      await move(FREE, 900, 30);
      replay(scene, "joined");
      scene.dataset.screen = "both";
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      if (!fixed) {
        await move(TAKEN, 800, 24);
        replay(scene, "bump");
        await wait(420);
        await move(ON_THE_GROUND, 520, 12);
      } else await wait(300);
      busy = false;
      return true;
    },
  };
}
