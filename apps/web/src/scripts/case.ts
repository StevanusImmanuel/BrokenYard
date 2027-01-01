// One case, from starting it to pasting the code.
import type { Me, Progress } from "contract";
import type { Guide } from "contract/case-content";
import { normalizeCode } from "contract/completion-code";
import en from "../i18n/en.json";
import { ApiError, getDebrief, getMe, giveUp, openHint, startCase, stopAgain, submitCode, tryAgain } from "../lib/api";
import { duration, fill } from "../lib/bench";
import { copyButtons, replay, rich, whileWorking } from "../lib/dom";
import { showAccount } from "./account";
import { caseClock } from "./case-clock";
import { checkupScene } from "./checkup-scene";
import { coverScene } from "./cover-scene";
import { doorScene } from "./door-scene";
import { fenceScene } from "./fence-scene";
import { noteScene } from "./note-scene";
import { openerScene } from "./opener-scene";
import { packingScene } from "./packing-scene";
import { photosScene } from "./photos-scene";
import { portsScene } from "./ports-scene";
import { proxyScene } from "./proxy-scene";
import { rebuildScene } from "./rebuild-scene";
import { redeployScene } from "./redeploy-scene";
import { reportScene } from "./report-scene";
import { systemScene } from "./system-scene";
import { closingScene } from "./closing-scene";
import { lockScene } from "./lock-scene";
import { nightScene } from "./night-scene";
import { rollbackScene } from "./rollback-scene";
import { scannerScene } from "./scanner-scene";
import { warmupScene } from "./warmup-scene";

const t = en.casePage;
const page = document.querySelector<HTMLElement>("[data-case]")!;
const id = page.dataset.case!;
const all = <T extends HTMLElement>(selector: string) => [...page.querySelectorAll<T>(selector)];
const one = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const drawing = one("[data-scene]");
const scene = { visit: systemScene, redeploy: redeployScene, proxy: proxyScene, door: doorScene, ports: portsScene, note: noteScene, rebuild: rebuildScene, warmup: warmupScene, cover: coverScene, photos: photosScene, opener: openerScene, packing: packingScene, report: reportScene, fence: fenceScene, checkup: checkupScene, scanner: scannerScene, closing: closingScene, lock: lockScene, rollback: rollbackScene, night: nightScene }[drawing.dataset.scene as Guide["scene"]](drawing);
const clock = caseClock(one("[data-clock]"), id);
const dog = one("[data-grep]");
const field = one<HTMLInputElement>("#code");
const says = one("#code-says");
const explanation = one("[data-debrief]");

type State = "new" | Progress["status"];
let state: State = "new";
/** Doing a case you've already solved once more. */
let isAgain = false;
const isFixed = () => state === "solved";

function setMood(mood: string) {
  dog.dataset.rest = mood;
  dog.dataset.mood = mood;
}

function show(next: State) {
  state = next;
  page.dataset.state = next;
  page.toggleAttribute("data-fixed", isFixed());
  one("[data-loading]").hidden = true;
  for (const el of all("[data-show]")) el.hidden = !el.dataset.show?.split(" ").includes(next);
  for (const el of all("[data-only-again]")) el.hidden = !isAgain;
  one("[data-ask]").hidden = isAgain;
  clock.show(next === "in_progress");
  // Once it's fixed, the drawing moves up next to the explanation.
  one(isFixed() ? "[data-solved-scene]" : "[data-first-scene]").prepend(one("[data-panel]"));
  setMood(isFixed() ? "happy" : "sniffing");
}

const isSignedOut = (e: unknown) => e instanceof ApiError && e.code === "SIGN_IN_REQUIRED";
function sayEnded() {
  one("[data-ended]").hidden = false;
}

const working = (button: HTMLElement, job: () => Promise<void>) => () => whileWorking(button, job);

function goTo(target: HTMLElement, focus = target) {
  target.scrollIntoView({ behavior: calm.matches ? "instant" : "smooth", block: "start" });
  focus.focus({ preventScroll: true });
}

// The four steps. One is open at a time, unless you open more yourself.
const steps = all("[data-step]");
const headOf = (step: HTMLElement) => step.querySelector<HTMLButtonElement>("[data-open-step]")!;
const PLACE = `case-${id}-step`;

function openStep(step: HTMLElement, open: boolean) {
  headOf(step).setAttribute("aria-expanded", String(open));
  step.querySelector<HTMLElement>("[data-body]")!.hidden = !open;
}

/** Makes this the step you're on: the ones before it are done, and only this one is open. */
function setStep(n: number) {
  steps.forEach((step, i) => {
    step.dataset.status = i + 1 < n ? "done" : i + 1 === n ? "now" : "later";
    openStep(step, i + 1 === n);
    headOf(step).setAttribute("aria-disabled", String(state === "new" && i > 0));
  });
  try {
    if (state !== "new") localStorage.setItem(PLACE, String(n));
  } catch {
    // Remembering the place is a nicety. Without storage you start from step 2 again.
  }
}
function goToStep(n: number) {
  setStep(n);
  const step = steps[n - 1]!;
  goTo(step, headOf(step));
}
function placeLeft(hintsOpened: number) {
  let left = 2;
  try {
    left = Number(localStorage.getItem(PLACE)) || 2;
  } catch {
    // Same as above.
  }
  return Math.min(4, Math.max(left, hintsOpened ? 3 : 2));
}
for (const step of steps) {
  const head = headOf(step);
  head.addEventListener("click", () => {
    if (head.getAttribute("aria-disabled") !== "true") openStep(step, head.getAttribute("aria-expanded") !== "true");
  });
}
for (const button of all("[data-go]")) button.addEventListener("click", () => {
  // The shop is up, so from here on it's your time.
  if (state === "in_progress") void clock.begin();
  goToStep(Number(button.dataset.go));
});

function useSession(code: string) {
  one("[data-session]").textContent = code;
  one<HTMLAnchorElement>("[data-zip]").href = page.dataset.download ?? "";
}

/** The time card above the explanation. Nothing if the clock never ran. */
function showTime(ms: number | null, best: number | null, hintCount: number, isBest = false) {
  one("[data-used]").textContent = hintCount > 1 ? fill(t.time.hints, { n: hintCount }) : hintCount ? t.time.oneHint : t.time.noHints;
  one("[data-time]").hidden = ms === null;
  one("[data-took]").textContent = ms === null ? "" : fill(t.time.took, { time: duration(ms) });
  one("[data-best]").textContent = isBest && best !== null ? t.time.newBest : best !== null && best !== ms ? fill(t.time.best, { time: duration(best) }) : "";
}
let bestMs: number | null = null;
/** From the last time they finished it. */
let usedHints = 0;

// Hints open in order, one at a time.
const hints = all("[data-hint]");
function openUpTo(count: number, fresh = false) {
  hints.forEach((hint, i) => {
    const button = hint.querySelector("button")!;
    const isOpen = i < count;
    if (isOpen && !hint.classList.contains("open")) {
      hint.classList.add("open");
      button.setAttribute("aria-expanded", "true");
      hint.querySelector("p")!.hidden = false;
      if (fresh) replay(hint, "just-opened");
    }
    const locked = i > count;
    button.setAttribute("aria-disabled", String(locked));
    hint.querySelector<HTMLElement>("[data-wait]")!.hidden = !locked;
  });
}
hints.forEach((hint, i) => {
  const button = hint.querySelector("button")!;
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-disabled") === "true") return;
    if (!hint.classList.contains("open")) {
      openUpTo(i + 1, true);
      // Being told is worth more than being counted, so the hint shows even if this fails.
      openHint(id, i + 1).catch((e: unknown) => isSignedOut(e) && sayEnded());
      return;
    }
    const text = hint.querySelector("p")!;
    text.hidden = !text.hidden;
    button.setAttribute("aria-expanded", String(!text.hidden));
  });
});

async function explain() {
  const title = one("#debrief");
  title.textContent = (isFixed() ? title.dataset.solved : title.dataset.gaveUp) ?? "";
  explanation.hidden = false;
  try {
    const { what, diff, next } = await getDebrief(id);
    one("[data-what]").replaceChildren(...rich(what));
    one("[data-next]").replaceChildren(...rich(next));
    one("[data-diff]").replaceChildren(
      ...diff.map((text) => {
        const line = document.createElement("span");
        line.textContent = text;
        if (text.startsWith("-")) line.className = "gone";
        if (text.startsWith("+")) line.className = "new";
        return line;
      }),
    );
    one("[data-explained]").hidden = false;
    one("[data-unexplained]").hidden = true;
  } catch {
    one("[data-explained]").hidden = true;
    one("[data-unexplained]").hidden = false;
  }
}
one("[data-explain]").addEventListener("click", () => void explain());

async function visit() {
  const seen = one("[data-seen]");
  const fixed = isFixed();
  if (await scene.play(fixed)) seen.textContent = (fixed ? seen.dataset.ok : seen.dataset.broken) ?? "";
}
const send = one("[data-send]");
send.addEventListener("click", working(send, visit));

const start = one("[data-start]");
start.addEventListener(
  "click",
  working(start, async () => {
    const failed = one("[data-start-failed]");
    failed.textContent = "";
    try {
      const { sessionCode } = await startCase(id);
      useSession(sessionCode);
      openUpTo(0);
      clock.set({ ms: 0, isRunning: false });
      show("in_progress");
      goToStep(2);
    } catch (e) {
      failed.textContent = isSignedOut(e) ? t.errors.ended : (failed.dataset.text ?? "");
    }
  }),
);

/** The good part: the cable goes in, the sun comes up, and the badge comes down on a rope. */
async function celebrate(newBadges: string[]) {
  show("solved");
  const prizes = all("[data-prize]").filter((prize) => newBadges.includes(prize.dataset.prize ?? ""));
  for (const prize of all("[data-prize]")) prize.hidden = !prizes.includes(prize);
  // More than one hang next to each other.
  prizes.forEach((prize, i) => prize.style.setProperty("--spot", String(i - (prizes.length - 1) / 2)));
  page.classList.add("celebrate");
  // Cron makes room for whatever's coming down.
  if (newBadges.length) one("[data-scene] .cron").setAttribute("data-away", "");
  explanation.scrollIntoView({ behavior: calm.matches ? "instant" : "smooth", block: "start" });
  one("#debrief").focus({ preventScroll: true });
  await scene.fix();
  await scene.play(true);
}

function refuse(text: string) {
  says.textContent = text;
  field.setAttribute("aria-invalid", "true");
  replay(field, "shake");
  field.focus();
}
field.addEventListener("input", () => {
  says.textContent = "";
  field.removeAttribute("aria-invalid");
});

const submit = one("[data-form] [type=submit]");
const checkCode = working(submit, async () => {
  const code = normalizeCode(field.value);
  if (!code) return refuse(says.dataset.shape ?? "");
  const other = code.slice(1, 3);
  if (other !== id) return refuse(fill(says.dataset.other ?? "", { other }));
  field.value = code;
  try {
    const { newBadges, ms, isBest, hints: used } = await submitCode(id, code);
    // The first time is always your fastest, so that's only worth saying from the second on.
    showTime(ms, isBest ? ms : bestMs, used, isBest && bestMs !== null);
    usedHints = used;
    if (isBest) bestMs = ms;
    isAgain = false;
    // The heading has to exist before the focus moves to it.
    state = "solved";
    const explained = explain();
    void celebrate(newBadges);
    await explained;
  } catch (e) {
    const reason = e instanceof ApiError ? e.code : undefined;
    if (reason === "SIGN_IN_REQUIRED") sayEnded();
    else refuse(reason === "CODE_MISMATCH" || reason === "TOO_MANY_ATTEMPTS" ? t.errors[reason] : t.errors.other);
  }
});
one("[data-form]").addEventListener("submit", (e) => {
  e.preventDefault();
  void checkCode();
});

const askAnswer = one("[data-ask]");
const sure = one("[data-sure]");
function confirming(on: boolean) {
  sure.hidden = !on;
  askAnswer.hidden = on;
  (on ? one("[data-keep]") : askAnswer).focus();
}
askAnswer.addEventListener("click", () => confirming(true));
one("[data-keep]").addEventListener("click", () => confirming(false));
sure.addEventListener("keydown", (e) => e.key === "Escape" && confirming(false));
const reveal = one("[data-reveal-answer]");
reveal.addEventListener(
  "click",
  working(reveal, async () => {
    const failed = one("[data-reveal-failed]");
    failed.textContent = "";
    try {
      await giveUp(id);
      show("gave_up");
      await explain();
      setStep(4);
      goTo(explanation, one("#debrief"));
    } catch (e) {
      if (isSignedOut(e)) sayEnded();
      else failed.textContent = failed.dataset.text ?? "";
    }
  }),
);

/** Back to a broken shop, with everything you typed or opened put away. */
function startOver() {
  isAgain = true;
  explanation.hidden = true;
  page.classList.remove("celebrate");
  one("[data-seen]").textContent = "";
  field.value = "";
  says.textContent = "";
  for (const hint of hints) {
    hint.classList.remove("open", "just-opened");
    hint.querySelector("p")!.hidden = true;
    hint.querySelector("button")!.setAttribute("aria-expanded", "false");
  }
  openUpTo(0);
  show("in_progress");
  scene.set(false);
}
const again = one("[data-again]");
again.addEventListener(
  "click",
  working(again, async () => {
    const failed = one("[data-again-failed]");
    failed.textContent = "";
    try {
      await tryAgain(id);
    } catch (e) {
      failed.textContent = isSignedOut(e) ? t.errors.ended : t.again.failed;
      return;
    }
    clock.set({ ms: 0, isRunning: false });
    startOver();
    goToStep(2);
  }),
);
one("[data-stop-again]").addEventListener("click", async () => {
  // If this doesn't get through, they're only back here the next time they open the page.
  await stopAgain(id).catch(() => {});
  isAgain = false;
  show("solved");
  scene.set(true);
  const me = await getMe().catch(() => undefined);
  usedHints = me?.progress.find((p) => p.caseId === id)?.hintsThisTime ?? usedHints;
  showTime(bestMs, bestMs, usedHints);
  await explain();
  goTo(explanation, one("#debrief"));
});

function open(me: Me) {
  showAccount(me);
  const mine = me.progress.find((p) => p.caseId === id);
  bestMs = mine?.bestMs ?? null;
  if (mine) {
    useSession(mine.sessionCode);
    clock.set(mine.clock);
  }
  if (mine?.isAgain) {
    startOver();
    openUpTo(mine.hintsThisTime);
    setStep(placeLeft(mine.hintsThisTime));
    return;
  }
  show(mine?.status ?? "new");
  scene.set(isFixed());
  if (!mine) return setStep(1);
  openUpTo(mine.hintsOpened);
  setStep(mine.status === "gave_up" ? 4 : placeLeft(mine.hintsOpened));
  if (isFixed()) showTime(mine.clock.ms && bestMs !== null ? mine.clock.ms : bestMs, bestMs, mine.hintsThisTime);
  if (mine.status !== "in_progress") void explain();
}

// You may have paused it in another tab. While the page was hidden, this one wouldn't know.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || state !== "in_progress") return;
  const mine = (await getMe().catch(() => undefined))?.progress.find((p) => p.caseId === id);
  if (mine && state === "in_progress") clock.set(mine.clock);
});

copyButtons(page);
try {
  open(await getMe());
} catch {
  one("[data-loading]").textContent = en.dashboard.trouble.heading;
}

if (import.meta.env.DEV) {
  const { answerCode } = await import("../lib/pretend-api");
  const over = document.createElement("a");
  over.href = "?sample=first";
  over.textContent = "Start over";
  one("[data-dev-note]").append(`Dev only. The right code is ${await answerCode(id)}. `, over);
}
