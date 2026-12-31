// Carries a case along the rail and lowers it onto the bench.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let running: Animation[] = [];

/** True once it's down. False if another case was picked on the way. */
export async function hoist(stage: HTMLElement, hook: HTMLElement, from: DOMRect, slot: HTMLElement) {
  for (const animation of running) animation.cancel();
  running = [];
  stage.hidden = true;
  if (calm.matches) return true;

  stage.hidden = false;
  const cable = stage.querySelector<HTMLElement>(".cable")!;
  const load = stage.querySelector<HTMLElement>(".load")!;
  const origin = stage.getBoundingClientRect();
  const to = slot.getBoundingClientRect();
  const beam = hook.getBoundingClientRect().top - origin.top + 14;
  const start = { x: from.left - origin.left, y: from.top - origin.top };
  const end = { x: to.left - origin.left, y: to.top - origin.top };
  const size = from.width / to.width;

  load.style.width = `${to.width}px`;
  load.replaceChildren(...[...slot.children].filter((el) => !(el as HTMLElement).hidden).map((el) => el.cloneNode(true)));
  load.classList.toggle("grayscale-90", slot.classList.contains("soon"));

  const along = Math.abs(end.x - start.x);
  const roll = 260 + along * 0.7;
  const lower = 260 + (end.y - start.y) * 1.3;
  const duration = roll + lower;
  const turn = roll / duration;
  const smooth = "cubic-bezier(0.45, 0, 0.3, 1)";
  const drop = "cubic-bezier(0.4, 0, 0.75, 0.7)";
  const line = (x: number, y: number) => `translate(${x - 2}px, ${beam}px) scaleY(${y - beam})`;

  running = [
    load.animate(
      [
        { transform: `translate(${start.x}px, ${start.y}px) scale(${size})`, easing: smooth },
        { transform: `translate(${end.x}px, ${start.y}px) scale(1)`, offset: turn, easing: drop },
        { transform: `translate(${end.x}px, ${end.y}px) scale(1)` },
      ],
      { duration, fill: "forwards" },
    ),
    cable.animate(
      [
        { transform: line(start.x + from.width / 2, start.y), easing: smooth },
        { transform: line(end.x + to.width / 2, start.y), offset: turn, easing: drop },
        { transform: line(end.x + to.width / 2, end.y) },
      ],
      { duration, fill: "forwards" },
    ),
  ];
  const mine = running;
  watch(load, mine[0]!);
  try {
    await mine[0]!.finished;
  } catch {
    return false; // Cancelled: another case is on its way.
  }

  // Down. The load becomes the one on the bench, and the cable winds back up.
  load.replaceChildren();
  const back = cable.animate([{ transform: line(end.x + to.width / 2, end.y) }, { transform: line(end.x + to.width / 2, beam) }], { duration: 380, easing: "ease-in", fill: "forwards" });
  running = [...mine, back];
  back.finished.then(() => (stage.hidden = true)).catch(() => {});
  return true;
}

/** Grep follows whatever's moving over his head, the same way he follows the pointer. */
function watch(load: HTMLElement, animation: Animation) {
  const look = () => {
    if (animation.playState !== "running") return;
    const box = load.getBoundingClientRect();
    dispatchEvent(new PointerEvent("pointermove", { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }));
    requestAnimationFrame(look);
  };
  look();
}
