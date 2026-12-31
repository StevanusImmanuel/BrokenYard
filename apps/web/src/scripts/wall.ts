// The badge wall: hangs every badge under the heading it belongs to.
import en from "../i18n/en.json";
import { getMe } from "../lib/api";
import { fill, towardsBadges } from "../lib/bench";
import { replay } from "../lib/dom";
import { showAccount } from "./account";

const t = en.wall;
const page = document.querySelector<HTMLElement>("[data-wall]")!;
const one = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
/** These need cases that aren't out yet. */
const later = ["halfway-there", "past-the-middle", "night-shift", "workshop-chief"];
const date = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric" });

page.addEventListener("click", (e) => {
  const hook = (e.target as Element).closest<HTMLElement>("[data-spin]");
  if (hook) replay(hook, "spinning");
});

try {
  const me = await getMe();
  showAccount(me);
  const towards: Record<string, readonly [number, number]> = towardsBadges(me);
  const badges = one<HTMLTemplateElement & HTMLElement>("template[data-badges]").content.cloneNode(true) as DocumentFragment;
  [...badges.querySelectorAll<HTMLElement>("[data-badge]")].forEach((badge, i) => {
    const id = badge.dataset.badge ?? "";
    const earned = me.badges.find((b) => b.id === id);
    const note = badge.querySelector("[data-note]")!;
    const [have, need] = towards[id] ?? [0, 1];
    badge.classList.add(`turn-${i + 1}`);
    badge.toggleAttribute("data-earned", earned !== undefined);
    if (earned) note.textContent = fill(t.since, { date: date.format(new Date(earned.earnedAt)) });
    else note.textContent = later.includes(id) ? t.waiting : fill(t.count, { have, need });
    if (earned || later.includes(id)) badge.querySelector("[data-bar]")!.remove();
    badge.style.setProperty("--done", String(have / need));
    one(`[data-group=${earned ? "yours" : later.includes(id) ? "later" : "reach"}]`).append(badge);
  });
  one("[data-none]").hidden = me.badges.length > 0;
  for (const group of page.querySelectorAll("[data-group]")) if (!group.children.length && group !== one("[data-group=yours]")) group.closest("section")!.hidden = true;
  const dog = one("[data-grep]");
  dog.dataset.rest = me.badges.length ? "happy" : "waiting";
  dog.dataset.mood = dog.dataset.rest;
  one("[data-loading]").hidden = true;
  one("[data-groups]").hidden = false;
} catch {
  one("[data-loading]").textContent = t.trouble;
}
