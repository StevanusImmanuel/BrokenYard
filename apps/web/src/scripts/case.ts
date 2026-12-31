// One case, from starting it to pasting the code.
import type { Me, Progress } from "contract";
import { normalizeCode } from "contract/completion-code";
import en from "../i18n/en.json";
import { ApiError, getDebrief, getMe, giveUp, openHint, startCase, submitCode } from "../lib/api";
import { copyButtons, replay, rich } from "../lib/dom";
import { showAccount } from "./account";
import { systemScene } from "./system-scene";

const t = en.casePage;
const page = document.querySelector<HTMLElement>("[data-case]")!;
const id = page.dataset.case!;
const all = <T extends HTMLElement>(selector: string) => [...page.querySelectorAll<T>(selector)];
const one = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const scene = systemScene(one("[data-scene]"));
const dog = one("[data-grep]");
const field = one<HTMLInputElement>("#code");
const says = one("#code-says");
const explanation = one("[data-debrief]");

type State = "new" | Progress["status"];
let state: State = "new";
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
  setMood(isFixed() ? "happy" : "sniffing");
}

const isSignedOut = (e: unknown) => e instanceof ApiError && e.code === "SIGN_IN_REQUIRED";
function sayEnded() {
  one("[data-ended]").hidden = false;
}

/** Runs one request at a time per button, and shows that it's working. */
function working(button: HTMLElement, job: () => Promise<void>) {
  const label = button.textContent;
  return async () => {
    if (button.getAttribute("aria-disabled") === "true") return;
    button.setAttribute("aria-disabled", "true");
    button.textContent = button.dataset.going ?? label;
    await job();
    button.removeAttribute("aria-disabled");
    button.textContent = label;
  };
}

function goTo(selector: string) {
  const target = one(selector);
  target.scrollIntoView({ behavior: calm.matches ? "instant" : "smooth", block: "start" });
  target.focus({ preventScroll: true });
}

function useSession(code: string) {
  one("[data-session]").textContent = code;
  one<HTMLAnchorElement>("[data-zip]").href = page.dataset.download ?? "";
}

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
  if (await scene.visit(fixed)) seen.textContent = (fixed ? seen.dataset.ok : seen.dataset.broken) ?? "";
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
      show("in_progress");
      goTo(matchMedia("(width < 640px)").matches ? "#hints" : "#work");
    } catch (e) {
      failed.textContent = isSignedOut(e) ? t.errors.ended : (failed.dataset.text ?? "");
    }
  }),
);
one("[data-resume]").addEventListener("click", () => goTo(matchMedia("(width < 640px)").matches ? "#hints" : "#work"));

/** The good part: the cable goes in, the sun comes up, and the badge comes down on a rope. */
async function celebrate(newBadges: string[]) {
  show("solved");
  for (const prize of all("[data-prize]")) prize.hidden = !newBadges.includes(prize.dataset.prize ?? "");
  page.classList.add("celebrate");
  // Cron makes room for whatever's coming down.
  if (newBadges.length) one("[data-scene] .cron").setAttribute("data-away", "");
  one(".hero").scrollIntoView({ behavior: calm.matches ? "instant" : "smooth", block: "end" });
  one("#debrief").focus({ preventScroll: true });
  await scene.plugIn();
  await visit();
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
  field.value = code;
  try {
    const { newBadges } = await submitCode(id, code);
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
      goTo("#debrief");
    } catch (e) {
      if (isSignedOut(e)) sayEnded();
      else failed.textContent = failed.dataset.text ?? "";
    }
  }),
);

function open(me: Me) {
  showAccount(me);
  const mine = me.progress.find((p) => p.caseId === id);
  show(mine?.status ?? "new");
  scene.set(isFixed());
  if (!mine) return;
  useSession(mine.sessionCode);
  openUpTo(mine.hintsOpened);
  if (mine.status !== "in_progress") void explain();
}

copyButtons(page);
try {
  open(await getMe());
} catch {
  one("[data-loading]").textContent = en.dashboard.trouble.heading;
}

if (import.meta.env.DEV) {
  const { answerCode } = await import("../lib/pretend-api");
  const again = document.createElement("a");
  again.href = "?sample=first";
  again.textContent = "Start over";
  one("[data-dev-note]").append(`Dev only. The right code is ${await answerCode(id)}. There's no ZIP yet. `, again);
}
