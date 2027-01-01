// Case 08: the shop is up in no time, and the database still has a backup to restore.
import { replay } from "../lib/dom";
import { run, wait, type Scene } from "./motion";
import { plugOf } from "./system-scene";

export function warmupScene(scene: HTMLElement): Scene {
  const bar = scene.querySelector<SVGElement>("[data-loaded]")!;
  const setPlug = plugOf(scene);
  let busy = false;
  const load = (t: number) => bar.setAttribute("transform", `translate(${770 * (1 - t)} 0) scale(${t} 1)`);

  function set(fixed: boolean) {
    scene.classList.remove("booting", "awake", "ready");
    setPlug(fixed ? 1 : 0);
    load(fixed ? 1 : 0);
    scene.dataset.screen = fixed ? "ok" : "idle";
  }
  set(false);

  async function boot(fixed: boolean) {
    scene.classList.add("booting");
    scene.classList.remove("awake", "ready");
    scene.dataset.screen = "idle";
    setPlug(0);
    load(0);
    await wait(250);
    const restoring = run(2300, load);
    await wait(300);
    if (!fixed) {
      // Up already, one knock, and that was it.
      scene.classList.add("awake");
      await wait(250);
      await run(420, (t) => setPlug(t * 0.94));
      replay(scene, "bump");
      await wait(300);
      await run(320, (t) => setPlug(0.94 * (1 - t)));
      scene.classList.remove("awake");
      scene.dataset.screen = "error";
    }
    await restoring;
    scene.classList.add("ready");
    if (fixed) {
      await wait(200);
      await run(600, setPlug);
      replay(scene, "joined");
      scene.classList.add("awake");
      await wait(250);
      scene.dataset.screen = "ok";
    }
  }

  return {
    set,
    fix: () => wait(300).then(() => {}),
    async play(fixed) {
      if (busy) return false;
      busy = true;
      await boot(fixed);
      busy = false;
      return true;
    },
  };
}
