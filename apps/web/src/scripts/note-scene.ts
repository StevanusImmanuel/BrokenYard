// Case 06: the database only wakes up when there's a password on the note.
import { replay } from "../lib/dom";
import { run, wait, type Scene } from "./motion";

const PINNED = [669, 104] as const;
const DELIVERED = [820, 112] as const;

export function noteScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const note = one("[data-note]");
  const drum = one("[data-drum]");
  let busy = false;

  one("[data-cable]").setAttribute("d", "M608 192C646 242 678 246 722 196");
  one("[data-plug]").setAttribute("transform", "translate(740 196)");

  /** 0 is on the board, 1 is at the database. */
  const fly = (t: number) => note.setAttribute("transform", `translate(${PINNED[0] + (DELIVERED[0] - PINNED[0]) * t} ${PINNED[1] + (DELIVERED[1] - PINNED[1]) * t - 62 * Math.sin(Math.PI * t)}) rotate(${10 * Math.sin(Math.PI * t)})`);
  const shake = (t: number) => drum.setAttribute("transform", `translate(${5 * Math.sin(t * Math.PI * 6) * (1 - t)} 0)`);
  fly(0);
  scene.dataset.screen = "idle";

  return {
    set(fixed) {
      fly(0);
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    // The password shows up on the note by itself, in the styles.
    async fix() {
      await wait(700);
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      scene.dataset.screen = "idle";
      await run(900, fly);
      await wait(200);
      if (fixed) {
        replay(scene, "asked");
        await wait(420);
      } else {
        replay(scene, "bump");
        await run(520, shake);
      }
      await run(620, (t) => fly(1 - t));
      scene.dataset.screen = fixed ? "ok" : "error";
      busy = false;
      return true;
    },
  };
}
