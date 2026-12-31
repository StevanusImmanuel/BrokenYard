// Asking a question: four short answers become one post.
import en from "../i18n/en.json";
import { ApiError, askQuestion, getMe } from "../lib/api";
import { whileWorking } from "../lib/dom";
import { links } from "../lib/links";
import { codeBlock } from "../lib/markdown";
import { showAccount } from "./account";

const t = en.community.form;
const page = document.querySelector<HTMLElement>("[data-ask-page]")!;
const one = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
const form = one<HTMLFormElement>("[data-form]");
const caseBox = one<HTMLSelectElement>("#case");
const title = one<HTMLInputElement>("#title");
const tried = one<HTMLTextAreaElement>("#tried");
const error = one<HTMLTextAreaElement>("#error");
const send = one("[type=submit]");
const step = () => form.querySelector<HTMLInputElement>("[name=step]:checked")?.value;
let sent = false;

function say(name: "step" | "title" | "tried", problem = "") {
  one(`#${name}-says`).textContent = problem;
  if (name === "step") return;
  if (problem) one(`#${name}`).setAttribute("aria-invalid", "true");
  else one(`#${name}`).removeAttribute("aria-invalid");
}
form.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.name === "step") say("step");
  if (el === title || (el as HTMLElement) === tried) say(el.id as "title" | "tried");
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const problems = [
    ["step", !step(), t.problems.step],
    ["title", title.value.trim().length < 10, t.problems.title],
    ["tried", !tried.value.trim(), t.problems.tried],
  ] as const;
  for (const [name, wrong, text] of problems) say(name, wrong ? text : "");
  const first = problems.find(([, wrong]) => wrong);
  if (first) return one(`#${first[0]}`).focus();

  const parts = [`**${t.got}**\n${step()}`, `**${t.triedLabel}**\n${tried.value.trim()}`];
  if (error.value.trim()) parts.push(`**${t.errorLabel}**\n${codeBlock(error.value)}`);
  void whileWorking(send, async () => {
    const problem = one("[data-problem]");
    problem.textContent = "";
    try {
      const { id } = await askQuestion({ caseId: caseBox.value, title: title.value.trim(), body: parts.join("\n\n"), hasSpoiler: one<HTMLInputElement>("#spoiler").checked });
      sent = true;
      location.assign(links.question(id));
    } catch (wrong) {
      const code = wrong instanceof ApiError ? wrong.code : undefined;
      problem.textContent = en.community.errors[code === "TOO_MANY_POSTS" || code === "SIGN_IN_REQUIRED" ? code : "other"];
    }
  });
});
addEventListener("beforeunload", (e) => {
  if (!sent && (title.value || tried.value || error.value)) e.preventDefault();
});

const about = new URLSearchParams(location.search).get("case");
if (about && [...caseBox.options].some((option) => option.value === about)) {
  caseBox.value = about;
  caseBox.dispatchEvent(new Event("sync"));
}
void getMe().then(showAccount, () => {});
