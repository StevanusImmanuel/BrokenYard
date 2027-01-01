// What the scroll plays on the front page while a part holds still. The check and the belt have their own files.
import { between, ease, playWithScroll, settle } from "./pins";

const one = (selector: string) => document.querySelector<HTMLElement>(selector);
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

/** Things that used to swing in by themselves. Here the scroll does it. */
function takeOver(things: HTMLElement[]) {
  for (const el of things) {
    el.classList.add("seen");
    el.style.transition = "none";
  }
}

// The opening: closer and closer to the little shop, because that's the first thing you'll fix.
const hero = one("[data-hero]");
if (hero) {
  const pile = one("[data-hero-pile]")!;
  const words = one("[data-hero-words]")!;
  const back = all("[data-hero-back]");
  // Where the shop is in the drawing.
  const SHOP = { x: 0.652, y: 0.66 };
  let move = { x: 0, y: 0 };
  let width = 0;
  const aim = () => {
    width = innerWidth;
    pile.style.transform = "";
    const frame = hero.getBoundingClientRect();
    const box = pile.getBoundingClientRect();
    const seen = Math.min(frame.height, document.documentElement.clientHeight - 66);
    move = { x: frame.width / 2 - (box.left - frame.left + box.width * SHOP.x), y: frame.height - seen * 0.52 - (box.top - frame.top + box.height * SHOP.y) };
  };
  pile.style.transformOrigin = `${SHOP.x * 100}% ${SHOP.y * 100}%`;
  playWithScroll(hero, (p) => {
    if (width !== innerWidth) aim();
    const near = ease(between(p, 0.04, 1));
    const gone = between(p, 0.02, 0.38);
    pile.style.transform = near ? `translate(${(move.x * near).toFixed(1)}px, ${(move.y * near).toFixed(1)}px) scale(${(1 + near * 1.25).toFixed(4)})` : "";
    words.style.opacity = String(1 - gone);
    words.style.transform = gone ? `translateX(${(-90 * gone).toFixed(1)}px)` : "";
    // Nothing you can't see should catch a click.
    words.style.visibility = gone === 1 ? "hidden" : "";
    for (const el of back) el.style.scale = (1 + near * Number(el.dataset.heroBack)).toFixed(4);
  });
}

// The first three cases come in along the rail, and swing until they hang still.
const riders = all("[data-rider]");
if (
  riders[0] &&
  playWithScroll(riders[0], (p) =>
    riders.forEach((el, i) => {
      const t = between(p, 0.02 + i * 0.13, 0.66 + i * 0.13);
      const left = (1 - t) ** 2;
      el.style.transform = t === 1 ? "" : `translateX(${(left * (innerWidth - el.offsetLeft + 80)).toFixed(1)}px) rotate(${(Math.sin(t * 15) * left * 9 + left * 5).toFixed(2)}deg)`;
    }),
  )
)
  takeOver(riders);

// Every badge jumps onto its own nail.
const medals = all("[data-medal]");
if (
  medals[0] &&
  playWithScroll(medals[0], (p) => {
    medals.forEach((el, i) => {
      const t = between(p, 0.04 + i * 0.075, 0.26 + i * 0.075);
      el.style.opacity = String(Math.min(1, t * 5));
      el.style.transform = t === 1 ? "" : `translateY(${((1 - settle(t)) * 300).toFixed(1)}px) rotate(${((1 - t) * (i % 2 ? 150 : -150)).toFixed(1)}deg) scale(${(0.55 + 0.45 * settle(t)).toFixed(3)})`;
    });
    one("[data-medals]")?.classList.toggle("gleam", p > 0.94);
  })
)
  takeOver(medals);

// The code goes through the wall, and nothing else does.
const crossing = one("[data-scrub='code']");
if (crossing) playWithScroll(crossing, (p) => crossing.style.setProperty("--p", ease(between(p, 0.12, 0.92)).toFixed(4)));
