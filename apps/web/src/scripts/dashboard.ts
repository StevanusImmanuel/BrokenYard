// The dashboard: your progress on the rail, and whichever case you pick brought down to the bench.
import type { Me, Progress } from "contract";
import en from "../i18n/en.json";
import { getMe } from "../lib/api";
import { daysAgo, fill, partOfDay, sky, standing, towardsBadges, whatsOnTheBench, yardLog, type BenchCase, type Standing } from "../lib/bench";
import { copyButtons, replay, write as fillIn, type Values } from "../lib/dom";
import { links } from "../lib/links";
import { showAccount } from "./account";
import { hoist } from "./hoist";

const t = en.dashboard;
const page = document.querySelector<HTMLElement>("[data-dashboard]")!;
const all = <T extends HTMLElement>(selector: string, inside: ParentNode = page) => [...inside.querySelectorAll<T>(selector)];
const one = <T extends HTMLElement>(selector: string, inside: ParentNode = page) => inside.querySelector<T>(selector)!;
const cases = JSON.parse(page.dataset.cases ?? "[]") as BenchCase[];
const rail = one("[data-rail]");
const picks = all<HTMLButtonElement>("[data-pick]", rail);
const levelButtons = all<HTMLButtonElement>("[data-level-button]");
const bench = one("[data-bench]");
const slot = one("[data-slot]");
const order = one("[data-order]");
const lamp = one<HTMLButtonElement>("[data-lamp]");
const dog = one("[data-grep]");
const now = new Date();
let progress: Progress[] = [];

page.dataset.sky = sky(now.getHours());
const when = (date: string | null | undefined) => (date ? daysAgo(new Date(date), now) : "");

function setLamp(on: boolean) {
  bench.classList.toggle("lit", on);
  lamp.setAttribute("aria-label", (on ? lamp.dataset.off : lamp.dataset.on) ?? "");
}
lamp.addEventListener("click", () => setLamp(!bench.classList.contains("lit")));

function setMood(mood: string) {
  dog.dataset.rest = mood;
  dog.dataset.mood = mood;
}

/** Fills in the texts, and points links at the case. */
function write(inside: ParentNode, values: Values, item?: BenchCase) {
  fillIn(inside, values);
  if (item) for (const link of all<HTMLAnchorElement>("[data-open]", inside)) link.href = links.case(item.slug);
}

const copyOf = (name: string) => one<HTMLTemplateElement & HTMLElement>(`template[data-${name}]`).content.cloneNode(true) as DocumentFragment;

function writeOrder(item: BenchCase, is: Standing) {
  const mine = progress.find((p) => p.caseId === item.id);
  const opened = mine?.hintsThisTime ?? 0;
  const first = mine?.hintsOpened ?? 0;
  const values: Values = {
    id: item.id,
    title: item.title,
    topic: item.topics.join(", "),
    level: item.level,
    story: item.story,
    hints: item.hints,
    opened,
    first,
    started: when(mine?.startedAt),
    finished: when(mine?.finishedAt),
    session: mine?.sessionCode ?? "",
    lesson: mine?.lesson ?? "",
    action: is === "soon" ? "" : fill(t.order.action[is], { id: item.id }),
  };
  order.dataset.standing = is;
  write(order, values, item);
  for (const el of all("[data-when]", order)) el.hidden = !el.dataset.when?.split(" ").includes(is);
  for (const el of all("[data-stamp]", order)) el.hidden = el.dataset.stamp !== is;
  // Only when a later go went differently.
  one("[data-first-hints]", order).hidden = first === opened;
  const button = one("a[data-open]", order);
  button.classList.toggle("act", is !== "solved");
  button.classList.toggle("plain", is === "solved");

  const envelopes = one("[data-envelopes]", order);
  envelopes.replaceChildren(
    ...Array.from({ length: item.hints }, (_, i) => {
      const envelope = copyOf("envelope");
      envelope.querySelector("svg")?.classList.toggle("shut", i >= opened);
      return envelope;
    }),
  );
  order.hidden = false;
  replay(order, "printing");
}

function settle(is: Standing) {
  slot.classList.remove("waiting");
  bench.classList.toggle("broken", is === "in_progress" || is === "gave_up");
  replay(bench, "landed");
  setLamp(is !== "soon");
  setMood(({ soon: "sniffing", new: "waiting", in_progress: "puzzled", solved: "happy", gave_up: "puzzled" } as const)[is]);
}

/** Hangs the cases of one level on the rail. */
function showLevel(level: string) {
  for (const button of levelButtons) button.setAttribute("aria-pressed", String(button.dataset.levelButton === level));
  for (const spot of all("[data-level]", rail)) spot.hidden = spot.dataset.level !== level;
  rail.scrollLeft = 0;
}
for (const button of levelButtons) {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    showLevel(button.dataset.levelButton ?? "");
    replay(one("ul", rail), "switched");
  });
}

async function pick(id: string) {
  const item = cases.find((c) => c.id === id);
  const button = picks.find((b) => b.dataset.pick === id);
  if (!item || !button) return;
  const is = standing(item, progress);
  writeOrder(item, is);
  setMood("waiting");
  if (button.closest<HTMLElement>("[data-level]")!.hidden) showLevel(item.level);

  // On a phone the rail scrolls sideways, so bring the case into view first.
  rail.scrollLeft = button.offsetLeft + button.offsetWidth / 2 - rail.clientWidth / 2;
  // Measured before the hook goes empty, because that's where the hoist sets off.
  const from = one("[data-icon]", button).getBoundingClientRect();
  for (const b of picks) b.setAttribute("aria-pressed", String(b === button));
  for (const el of all("[data-item]", slot)) el.hidden = el.dataset.item !== id;
  slot.classList.toggle("soon", is === "soon");
  slot.classList.add("waiting");
  if (await hoist(one("[data-hoist]"), button, from, slot)) settle(is);
}
rail.addEventListener("click", (e) => {
  const button = (e.target as Element).closest<HTMLElement>("[data-pick]");
  if (button?.dataset.pick && button.getAttribute("aria-pressed") !== "true") void pick(button.dataset.pick);
});
// Arrow keys walk along the rail.
rail.addEventListener("keydown", (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  const here = picks.filter((button) => !button.closest<HTMLElement>("[data-level]")!.hidden);
  const at = here.indexOf(document.activeElement as HTMLButtonElement);
  if (!step || at < 0) return;
  e.preventDefault();
  here[at + step]?.focus();
});

function writeRail() {
  for (const button of picks) {
    const item = cases.find((c) => c.id === button.dataset.pick)!;
    const is = standing(item, progress);
    button.dataset.standing = is;
    one("[data-status]", button).textContent = t.rail.status[is];
  }
  for (const button of levelButtons) {
    const mine = cases.filter((item) => item.level === button.dataset.levelButton);
    one("[data-level-count]", button).textContent = fill(t.rail.done, { n: mine.filter((item) => standing(item, progress) === "solved").length, total: mine.length });
  }
  rail.inert = false;
}

function writeProgress() {
  const is = cases.map((item) => standing(item, progress));
  const count = (...wanted: Standing[]) => is.filter((s) => wanted.includes(s)).length;
  const solved = count("solved");
  const card = one("[aria-labelledby='progress']");
  write(card, {
    solved,
    total: cases.length,
    open: cases.filter((item) => item.published).length,
    soon: en.landing.cases.levels.flatMap((level) => level.titles).length - count("new", "in_progress", "solved", "gave_up"),
    hints: progress.reduce((sum, p) => sum + p.hintsOpened, 0),
  });
  one("[data-gauge]").style.setProperty("--done", String(solved / cases.length));
  all("[data-part]").forEach((part, i) => part.toggleAttribute("data-on", i < solved));
}

function writeWall(me: Me) {
  const towards: Record<string, readonly [number, number]> = towardsBadges(me);
  for (const el of all("[data-badge]")) {
    const id = el.dataset.badge ?? "";
    const [have, need] = towards[id] ?? [0, 1];
    const mine = me.badges.some((badge) => badge.id === id);
    el.toggleAttribute("data-earned", mine);
    el.style.setProperty("--done", String(mine ? 1 : have / need));
    one("[data-count]", el).textContent = mine ? t.wall.yours : fill(t.wall.count, { have, need });
  }
}

function writeLog(me: Me) {
  const badgeNames: Record<string, { name: string }> = en.badges;
  const marks = { started: ">", solved: "✔", gave_up: "?", earned: "+" };
  const lines = yardLog(me).slice(0, 8);
  const list = one("[data-log]");
  list.replaceChildren();
  lines.forEach(({ at, what, id }, i) => {
    const line = copyOf("log-line");
    write(line, { when: when(at), text: fill(t.log.what[what], { id, badge: badgeNames[id]?.name ?? id }) });
    line.querySelector("time")!.dateTime = at;
    const mark = one("[data-mark]", line);
    mark.textContent = marks[what];
    mark.classList.add(what === "gave_up" ? "text-coral-soft" : "text-yellow");
    line.firstElementChild!.classList.add(`turn-${i + 1}`);
    list.append(line);
  });
  if (!lines.length) {
    const empty = document.createElement("li");
    empty.className = "text-dim";
    empty.textContent = t.log.empty;
    list.append(empty);
  }
}

function writeNotes(open: BenchCase | undefined) {
  const notes = one("[data-notes]");
  notes.replaceChildren();
  for (const item of cases) {
    const learned = progress.find((p) => p.caseId === item.id && p.lesson);
    const name = learned ? "note" : item === open ? "blank" : undefined;
    if (!name) continue;
    const line = copyOf(name);
    const peeked = learned?.status === "gave_up" ? `. ${t.notebook.peeked}` : "";
    write(line, { id: item.id, title: item.title, lesson: learned?.lesson ?? "", peeked }, item);
    notes.append(line);
  }
}

function render(me: Me) {
  progress = me.progress;
  const name = me.displayName.trim().split(/\s+/)[0] || me.username;
  const { mood, item } = whatsOnTheBench(cases, progress);
  one("[data-hello]").textContent = fill(t.hello[mood === "first" ? "first" : partOfDay(now.getHours())], { name });
  one("[data-lead]").textContent = fill(t.lead[mood], { id: item?.id ?? "" });
  if (item) for (const card of all(`[data-show~="${mood}"]`)) write(card, { id: item.id, title: item.title }, item);
  show(mood);
  showAccount(me);
  writeRail();
  writeNotes(mood === "done" ? undefined : item);
  writeWall(me);
  writeLog(me);
  // One frame later, so the needle and the bars start from empty and sweep up.
  requestAnimationFrame(() => requestAnimationFrame(writeProgress));
  if (item) void pick(item.id);
}

function show(state: string) {
  page.dataset.state = state;
  for (const el of all("[data-show]")) el.hidden = !el.dataset.show?.split(" ").includes(state);
  one("[data-ready]").hidden = state === "trouble";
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

copyButtons(page);
void load();
