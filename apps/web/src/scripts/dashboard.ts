// Fills the dashboard with your progress once the API answers.
import type { Me } from "contract";
import { getMe } from "../lib/api";
import { daysAgo, fill, partOfDay, sky, whatsOnTheBench, type BenchCase } from "../lib/bench";
import { links } from "../lib/links";
import en from "../i18n/en.json";
import { showAccount } from "./account";

const t = en.dashboard;
const page = document.querySelector<HTMLElement>("[data-dashboard]")!;
const all = <T extends HTMLElement>(selector: string, inside: ParentNode = page) => [...inside.querySelectorAll<T>(selector)];
const one = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
const cases = JSON.parse(page.dataset.cases ?? "[]") as BenchCase[];
const bench = one("[data-bench]");
const lamp = one<HTMLButtonElement>("[data-lamp]");
const now = new Date();

page.dataset.sky = sky(now.getHours());

function setLamp(on: boolean) {
  bench.classList.toggle("lit", on);
  lamp.setAttribute("aria-label", (on ? lamp.dataset.off : lamp.dataset.on) ?? "");
}
lamp.addEventListener("click", () => setLamp(!bench.classList.contains("lit")));

const text = ({ id, title }: BenchCase) => ({ id, title });

/** Swaps {names} for values, and points links at the case. */
function write(inside: ParentNode, values: Record<string, string | number>, item?: BenchCase) {
  for (const el of all("[data-text]", inside)) el.textContent = fill(el.textContent, values).trim();
  if (item) for (const link of all<HTMLAnchorElement>("[data-open]", inside)) link.href = links.case(item.slug);
}

function show(state: string) {
  page.dataset.state = state;
  for (const el of all("[data-show]")) el.hidden = !el.dataset.show?.split(" ").includes(state);
  one("[data-ready]").hidden = state === "trouble";
}

function writeNotes(me: Me, open: BenchCase | undefined) {
  const notes = one("[data-notes]");
  const add = (name: string, values: Record<string, string>, item: BenchCase) => {
    const line = one<HTMLTemplateElement & HTMLElement>(`[data-${name}]`).content.cloneNode(true) as DocumentFragment;
    write(line, values, item);
    line.querySelector("a")?.setAttribute("aria-label", fill(t.notebook.readLabel, values));
    notes.append(line);
  };
  for (const item of cases) {
    const learned = me.progress.find((p) => p.caseId === item.id && p.lesson);
    if (!learned?.lesson) continue;
    add("note", { ...text(item), lesson: learned.lesson, peeked: learned.status === "gave_up" ? `. ${t.notebook.peeked}` : "" }, item);
  }
  if (open) add("blank", text(open), open);
}
function render(me: Me) {
  const name = me.displayName.trim().split(/\s+/)[0] || me.username;
  const current = whatsOnTheBench(cases, me.progress);
  const { state, item } = current;

  one("[data-hello]").textContent = fill(t.hello[state === "first" ? "first" : partOfDay(now.getHours())], { name });
  one("[data-lead]").textContent = fill(t.lead[state], { id: item?.id ?? "" });
  if (item) {
    const progress = current.state === "going" ? current.progress : undefined;
    const values = {
      ...text(item),
      hints: item.hints,
      opened: progress?.hintsOpened ?? 0,
      when: progress ? daysAgo(new Date(progress.startedAt), now) : "",
    };
    for (const card of all(`[data-show~="${state}"]`)) write(card, values, item);
    if (progress) one("[data-session]").textContent = progress.sessionCode;
  }
  for (const el of all("[data-item]")) el.hidden = el.dataset.item !== item?.id;
  for (const el of all("[data-badge]")) {
    const mine = me.badges.some((badge) => badge.id === el.dataset.badge);
    el.toggleAttribute("data-earned", mine);
    if (mine) el.querySelector("[data-how]")!.textContent = el.dataset.yours ?? "";
  }
  writeNotes(me, item);
  showAccount(me);
  show(state);

  const dog = one("[data-grep]");
  dog.dataset.rest = { first: "waiting", next: "sniffing", going: "puzzled", done: "happy" }[state];
  dog.dataset.mood = dog.dataset.rest;
  bench.classList.toggle("broken", state === "going");
  bench.classList.add("drop");
  setLamp(true);
}

async function load() {
  try {
    render(await getMe());
  } catch {
    one("[data-hello]").textContent = t.loading;
    one("[data-lead]").textContent = "";
    show("trouble");
  }
}

const retry = one<HTMLButtonElement>("[data-retry]");
retry.addEventListener("click", async () => {
  if (retry.getAttribute("aria-disabled") === "true") return;
  retry.setAttribute("aria-disabled", "true");
  retry.textContent = retry.dataset.trying ?? "";
  await load();
  retry.removeAttribute("aria-disabled");
  retry.textContent = t.trouble.retry;
});

const copy = one<HTMLButtonElement>("[data-copy]");
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(one("[data-command]").textContent);
  } catch {
    return; // The command is on screen to select by hand.
  }
  copy.textContent = copy.dataset.copied ?? "";
  setTimeout(() => (copy.textContent = t.going.copy), 2000);
});

void load();
