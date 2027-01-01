// The drawing of the running system. A visitor walks the cable, and turns back where it's unplugged.
import { replay } from "../lib/dom";
import { run, wait, walker, type Scene } from "./motion";

/** 0 is lying on the ground, 1 is in the database's socket. */
export function plugOf(scene: HTMLElement) {
  const cable = scene.querySelector("[data-cable]")!;
  const plug = scene.querySelector("[data-plug]")!;
  return (t: number) => {
    const curve = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c;
    const x = curve(692, 690, 740);
    const y = curve(250, 120, 196);
    cable.setAttribute("d", `M608 192C${632 + 14 * t} ${262 - 20 * t} ${x - 62} ${y + 16 + 34 * t} ${x - 18} ${y}`);
    plug.setAttribute("transform", `translate(${x} ${y}) rotate(${16 * (1 - t)})`);
  };
}

export function systemScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const wireIn = one<SVGPathElement>("[data-wire=in]");
  const cable = one<SVGPathElement>("[data-cable]");
  const visitor = one("[data-visitor]");
  const walk = walker(visitor);
  const setPlug = plugOf(scene);
  let busy = false;

  setPlug(0);
  scene.dataset.screen = "idle";

  return {
    set(fixed: boolean) {
      setPlug(fixed ? 1 : 0);
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    async fix() {
      await run(1000, setPlug);
      replay(scene, "joined");
    },
    async play(fixed: boolean) {
      if (busy) return false;
      busy = true;
      scene.dataset.screen = "idle";
      visitor.classList.remove("sad");
      visitor.classList.add("out");
      await walk(wireIn, 750);
      await wait(160);
      await walk(cable, 650);
      replay(scene, fixed ? "asked" : "bump");
      visitor.classList.toggle("sad", !fixed);
      await wait(420);
      await walk(cable, 480, true);
      await walk(wireIn, 600, true);
      visitor.classList.remove("out");
      scene.dataset.screen = fixed ? "ok" : "error";
      busy = false;
      return true;
    },
  };
}
