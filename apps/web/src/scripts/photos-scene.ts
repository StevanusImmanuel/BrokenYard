// Case 10: the photo gets as far as the cupboard, and the shop isn't allowed to open it.
import { replay } from "../lib/dom";
import { wait, walker, type Scene } from "./motion";

export function photosScene(scene: HTMLElement): Scene {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const wireIn = one<SVGPathElement>("[data-wire=in]");
  const cable = one<SVGPathElement>("[data-cable]");
  const photo = one("[data-photo]");
  const kept = one("[data-kept]");
  const walk = walker(photo);
  let busy = false;

  cable.setAttribute("d", "M608 192C646 242 678 246 722 196");
  one("[data-plug]").setAttribute("transform", "translate(740 196)");
  scene.dataset.screen = "idle";

  return {
    set(fixed) {
      kept.classList.toggle("in", fixed);
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    async fix() {
      kept.classList.remove("in");
      await wait(900);
    },
    async play(fixed) {
      if (busy) return false;
      busy = true;
      scene.dataset.screen = "idle";
      kept.classList.remove("in");
      photo.classList.add("out");
      await walk(wireIn, 750);
      await wait(160);
      await walk(cable, 650);
      if (fixed) {
        photo.classList.remove("out");
        kept.classList.add("in");
        await wait(350);
      } else {
        replay(scene, "bump");
        await wait(460);
        await walk(cable, 480, true);
        await walk(wireIn, 600, true);
        photo.classList.remove("out");
      }
      scene.dataset.screen = fixed ? "ok" : "error";
      busy = false;
      return true;
    },
  };
}
