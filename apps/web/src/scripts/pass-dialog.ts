// Opens someone's yard pass and badge wall when you pick their name.
import type { Pass } from "contract";
import en from "../i18n/en.json";
import { ApiError, getPass } from "../lib/api";
import { fill } from "../lib/bench";
import { replay } from "../lib/dom";
import { drawPass } from "../lib/pass";

const t = en.pass;
const dialog = document.querySelector<HTMLDialogElement>("[data-visit]")!;
const one = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
let latest = 0;
let who = "";
let me = "";
/** Who's looking, so your own pass gets a way to change it. */
export const iAm = (username: string) => (me = username);

function show(part: "loading" | "problem" | "ready") {
  for (const name of ["loading", "problem", "ready"]) one(`[data-visit-${name}]`).hidden = name !== part;
}

function draw(pass: Pass) {
  drawPass(one("[data-pass]"), pass);
  const name = one("#visit-name");
  name.textContent = fill(t.wall, { name: pass.displayName });
  one("[data-visit-count]").textContent = pass.badges.length ? fill(t.badges, { n: pass.badges.length, total: Object.keys(en.badges).length }) : t.noBadges;
  one("[data-visit-mine]").hidden = pass.username !== me;
  let turn = 0;
  for (const spot of dialog.querySelectorAll<HTMLElement>("[data-visit-badge]")) {
    const earned = pass.badges.some((badge) => badge.id === spot.dataset.visitBadge);
    spot.toggleAttribute("data-earned", earned);
    spot.style.setProperty("--order", String(earned ? (turn += 1) : 0));
    spot.querySelector<HTMLElement>("[data-visit-missing]")!.hidden = earned;
  }
  show("ready");
  name.focus();
  replay(one("[data-pass]"), "changed");
}

async function load() {
  const mine = (latest += 1);
  show("loading");
  try {
    const pass = await getPass(who);
    if (mine === latest && dialog.open) draw(pass);
  } catch (problem) {
    if (mine !== latest) return;
    const isGone = problem instanceof ApiError && problem.code === "NOT_FOUND";
    const says = one("[data-visit-problem]");
    says.querySelector("h2")!.textContent = isGone ? t.gone : t.trouble;
    says.querySelector("p")!.textContent = isGone ? t.goneBody : t.troubleBody;
    one("[data-visit-retry]").hidden = isGone;
    show("problem");
    says.querySelector("h2")!.focus();
  }
}

/** Turns a button with someone's name on it into the way to their pass. */
export function opensPass(button: HTMLButtonElement, person: { username: string; displayName: string } | null) {
  if (!person) {
    // Whoever deleted their account has no pass anymore, so there's nothing to open.
    const plain = document.createElement("span");
    plain.className = button.className.replace("who ", "");
    plain.append(...button.childNodes);
    return button.replaceWith(plain);
  }
  button.setAttribute("aria-haspopup", "dialog");
  button.title = fill(t.open, { name: person.displayName });
  button.addEventListener("click", () => {
    who = person.username;
    dialog.showModal();
    dialog.scrollTop = 0;
    void load();
  });
}

one("[data-visit-close]").addEventListener("click", () => dialog.close());
one("[data-visit-retry]").addEventListener("click", () => void load());
// Next to the board counts as closing it too.
dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());
