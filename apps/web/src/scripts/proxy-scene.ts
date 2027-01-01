// Case 03: the visitor gets to Nginx, and Nginx knocks on a port where nobody is listening.
import { replay } from "../lib/dom";
import { run, wait, walker, type Scene } from "./motion";

const WRONG = 166;
const RIGHT = 224;

export function proxyScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const wireIn = one<SVGPathElement>("[data-wire=in]");
  const cable = one<SVGPathElement>("[data-cable]");
  const plug = one("[data-plug]");
  const visitor = one("[data-visitor]");
  const walk = walker(visitor);
  let busy = false;

  /** 0 is in the port that's boarded up, 1 in the one the shop listens on. In between, it's pulled out. */
  function setPlug(t: number) {
    const x = 508 - 34 * Math.sin(Math.PI * t);
    const y = WRONG + (RIGHT - WRONG) * t;
    cable.setAttribute("d", `M410 190C436 ${208 + 30 * t} ${x - 54} ${y + 22} ${x - 18} ${y}`);
    plug.setAttribute("transform", `translate(${x} ${y})`);
  }
  setPlug(0);
  scene.dataset.screen = "idle";

  return {
    set(fixed) {
      setPlug(fixed ? 1 : 0);
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    async fix() {
      await run(900, setPlug);
      replay(scene, "joined");
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      scene.dataset.screen = "idle";
      visitor.classList.remove("sad");
      visitor.classList.add("out");
      await walk(wireIn, 650);
      await wait(320);
      await walk(cable, 600);
      replay(scene, fixed ? "asked" : "bump");
      visitor.classList.toggle("sad", !fixed);
      await wait(460);
      await walk(cable, 450, true);
      await walk(wireIn, 520, true);
      visitor.classList.remove("out");
      scene.dataset.screen = fixed ? "ok" : "bad";
      busy = false;
      return true;
    },
  };
}
