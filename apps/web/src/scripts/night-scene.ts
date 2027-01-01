// Case 20: one alarm hides the next, all the way to the morning.
import { run, wait, type Scene } from "./motion";

/** Where you stand when you look at each of them. */
const STOPS = [270, 484, 736];
const GROUND = 244;

export function nightScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const worker = one("[data-worker]");
  const alarms = [...scene.querySelectorAll("[data-alarm]")];
  let busy = false;

  one("[data-cable]").setAttribute("d", "M410 190C440 236 500 240 538 210");
  one("[data-plug]").setAttribute("visibility", "hidden");
  const walk = (from: number, to: number) => run(650, (t) => worker.setAttribute("transform", `translate(${from + (to - from) * t} ${GROUND - Math.abs(Math.sin(t * Math.PI * 4)) * 6})`));

  function set(fixed: boolean) {
    // You only see the first one. The others are behind it.
    alarms.forEach((alarm, i) => alarm.classList.toggle("on", !fixed && i === 0));
    worker.classList.remove("out", "lost");
    scene.dataset.screen = fixed ? "ok" : "bad";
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
      worker.classList.add("out");
      let at = 250;
      for (const [i, stop] of STOPS.entries()) {
        await walk(at, stop);
        at = stop;
        alarms[i]!.classList.add("on");
        worker.classList.toggle("lost", !fixed);
        await wait(550);
        if (fixed) alarms[i]!.classList.remove("on");
        else worker.classList.remove("lost");
        await wait(200);
      }
      scene.dataset.screen = fixed ? "ok" : "bad";
      await wait(300);
      if (!fixed) worker.classList.add("lost");
      busy = false;
      return true;
    },
  };
}
