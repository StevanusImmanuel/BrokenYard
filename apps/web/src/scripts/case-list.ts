// The case list: puts your progress on it, and opens the containers.
import en from "../i18n/en.json";
import { getMe } from "../lib/api";
import { duration, fill, standing, whatsOnTheBench, type BenchCase } from "../lib/bench";
import { links } from "../lib/links";
import { showAccount } from "./account";
import { shutterOf } from "./shutter";

const t = en.cases;
const page = document.querySelector<HTMLElement>("[data-list]")!;
const all = <T extends HTMLElement>(selector: string) => [...page.querySelectorAll<T>(selector)];
const one = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
const cases = JSON.parse(page.dataset.cases ?? "[]") as BenchCase[];

/** Opens or shuts the container of a level. Only the ones with a shutter. */
const flips = new Map<string, () => void>();
for (const button of all("[data-doors-button]")) {
  const box = button.closest<HTMLElement>("[data-container]")!;
  const flip = shutterOf(box);
  const toggle = () => {
    const open = flip();
    button.setAttribute("aria-expanded", String(open));
    button.textContent = (open ? button.dataset.shut : button.dataset.open) ?? "";
  };
  flips.set(box.dataset.container ?? "", toggle);
  button.addEventListener("click", toggle);
  // The shutter looks like something you'd pull up, so you can.
  for (const door of box.querySelectorAll("[data-shutter], [data-padlock]")) door.addEventListener("click", toggle);
}

try {
  const me = await getMe();
  showAccount(me);
  const fixed: Record<string, number> = {};
  for (const item of cases) {
    const is = standing(item, me.progress);
    fixed[item.level] = (fixed[item.level] ?? 0) + (is === "solved" ? 1 : 0);
    const row = one(`[data-case-row="${item.id}"]`);
    row.dataset.standing = is;
    const best = me.progress.find((p) => p.caseId === item.id)?.bestMs;
    row.querySelector("[data-status]")!.textContent = is === "solved" && best ? fill(t.solvedIn, { time: duration(best) }) : t.status[is];
    const link = row.querySelector("[data-action]");
    if (!link || is === "soon") continue;
    link.textContent = t.action[is];
    link.setAttribute("aria-label", fill(t.actionLabel, { action: t.action[is], id: item.id, title: item.title }));
  }
  for (const [level, n] of Object.entries(fixed)) {
    one(`[data-container=${level}] [data-count]`).textContent = fill(t.fixed, { n, total: cases.filter((item) => item.level === level).length });
  }

  const { mood, item } = whatsOnTheBench(cases, me.progress);
  const dog = one("[data-grep]");
  dog.dataset.rest = { first: "waiting", next: "sniffing", going: "puzzled", done: "happy" }[mood];
  dog.dataset.mood = dog.dataset.rest;
  if (mood === "done" || !item) {
    one("[data-next]").hidden = true;
    one("[data-all-done]").hidden = false;
    const all = en.landing.cases.levels.flatMap((level) => level.titles).length;
    one("[data-done-body]").textContent = cases.length < all ? fill(t.next.doneBody, { id: String(cases.length + 1).padStart(2, "0") }) : t.next.allDone;
    one("[aria-labelledby=next]").removeAttribute("aria-labelledby");
  } else {
    one("[data-next-label] span").textContent = t.next[mood];
    one("[data-next-title]").textContent = `${item.id} ${item.title}`;
    const link = one<HTMLAnchorElement>("[data-next-link]");
    link.textContent = mood === "going" ? t.next.keep : fill(t.next.open, { id: item.id });
    link.href = links.case(item.slug);
    for (const icon of all("[data-item]")) icon.hidden = icon.dataset.item !== item.id;
    one("[data-next]").classList.add("arrived");
    // No need to look for it: the container your next case is in rolls up by itself.
    flips.get(item.level)?.();
  }
} catch {
  one("[data-trouble]").hidden = false;
}
