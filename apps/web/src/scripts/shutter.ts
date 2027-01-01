// The shutter on a container: off comes the lock, and it rolls up like a garage door.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const MS = 1350;

/** Everything that moves, from shut to open. Shutting plays the same thing backwards. */
function roll(box: HTMLElement): Animation[] {
  const one = (selector: string) => box.querySelector<HTMLElement>(selector)!;
  const [hold, shutter] = [one("[data-hold]"), one("[data-shutter]")];
  const down = shutter.offsetHeight;
  const move = (el: Element, frames: Keyframe[]) => el.animate(frames, { duration: MS, fill: "both" });
  const pull = "cubic-bezier(0.45, 0, 0.2, 1)";
  return [
    move(one("[data-shackle]"), [{ transform: "none" }, { transform: "translateY(-9px)", offset: 0.1 }, { transform: "translateY(-9px)" }]),
    move(one("[data-padlock]"), [
      { visibility: "visible", transform: "none", opacity: 1 },
      { transform: "rotate(-14deg)", opacity: 1, offset: 0.12, easing: "ease-in" },
      { visibility: "visible", transform: "translateY(60px) rotate(38deg)", opacity: 1, offset: 0.27 },
      { visibility: "hidden", transform: "translateY(60px) rotate(38deg)", opacity: 0, offset: 0.28 },
      { visibility: "hidden", transform: "translateY(60px) rotate(38deg)", opacity: 0 },
    ]),
    // It sticks for a moment, and then it goes.
    move(shutter, [
      { transform: "none" },
      { transform: "none", offset: 0.16, easing: "ease-out" },
      { transform: "translateY(-12px)", offset: 0.24 },
      { transform: "translateY(-8px)", offset: 0.3, easing: pull },
      { transform: getComputedStyle(shutter).transform, offset: 0.82 },
      { transform: getComputedStyle(shutter).transform },
    ]),
    move(one("[data-roll]"), [{ backgroundPositionY: "0px" }, { backgroundPositionY: "0px", offset: 0.3, easing: pull }, { backgroundPositionY: "-96px", offset: 0.82 }, { backgroundPositionY: "-96px" }]),
    move(one("[data-dark]"), [{ opacity: 0.75 }, { opacity: 0.75, offset: 0.35 }, { opacity: 0, offset: 0.85 }, { opacity: 0 }]),
    // There's more in there than fits behind the shutter, so the container grows once you can see in.
    move(hold, [{ height: `${down}px` }, { height: `${down}px`, offset: 0.5, easing: "cubic-bezier(0.3, 0, 0.2, 1)" }, { height: `${hold.offsetHeight}px` }]),
  ];
}

/** Gives back a way to open and shut it. */
export function shutterOf(box: HTMLElement) {
  let isOpen = box.dataset.doors === "open";
  let moving: Animation[] = [];

  return () => {
    isOpen = !isOpen;
    if (calm.matches) {
      box.dataset.doors = isOpen ? "open" : "shut";
      return isOpen;
    }
    // Changing your mind halfway turns it around.
    if (moving.length) for (const one of moving) one.reverse();
    else {
      box.dataset.doors = "open";
      moving = roll(box);
      if (!isOpen) for (const one of moving) one.reverse();
    }
    const mine = moving;
    void Promise.all(mine.map((one) => one.finished)).then(
      () => {
        if (moving !== mine || mine.some((one) => one.playState !== "finished")) return;
        box.dataset.doors = isOpen ? "open" : "shut";
        for (const one of mine) one.cancel();
        moving = [];
        // It lands with a thud.
        if (!isOpen) box.querySelector("[data-shutter]")!.animate([{ transform: "none" }, { transform: "translateY(-7px)", easing: "ease-in" }, { transform: "none" }, { transform: "translateY(-2px)" }, { transform: "none" }], { duration: 300, easing: "ease-out" });
      },
      () => {},
    );
    return isOpen;
  };
}
