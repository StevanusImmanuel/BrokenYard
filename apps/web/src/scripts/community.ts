// The list of questions, with search and filters that stay in the address.
import type { QuestionSummary } from "contract";
import en from "../i18n/en.json";
import { getMe, getQuestions, type QuestionFilter } from "../lib/api";
import { fill, timeAgo } from "../lib/bench";
import { whileWorking } from "../lib/dom";
import { links } from "../lib/links";
import { showAccount } from "./account";
import { iAm, opensPass } from "./pass-dialog";

const t = en.community;
const page = document.querySelector<HTMLElement>("[data-community]")!;
const one = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
const form = one<HTMLFormElement>("[data-filter]");
const found = one("[data-found]");
const list = one("[data-questions]");
const more = one("[data-more]");
const row = one<HTMLTemplateElement & HTMLElement>("[data-row]");
let cursor: string | null = null;
let latest = 0;

const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
const filter = (): QuestionFilter => ({ caseId: field("case").value, words: field("q").value.trim(), waiting: field("waiting").checked });
const plural = (n: number, words: { one: string; other: string }) => (n === 1 ? words.one : fill(words.other, { n }));

function draw(question: QuestionSummary, i: number) {
  const item = row.content.cloneNode(true) as DocumentFragment;
  const get = (name: string) => item.querySelector<HTMLElement>(`[data-${name}]`)!;
  const title = item.querySelector<HTMLAnchorElement>("[data-title]")!;
  title.textContent = question.title;
  title.href = links.question(question.id);
  get("case").textContent = question.caseId;
  get("who").textContent = question.author?.displayName ?? t.deleted;
  opensPass(get("who") as HTMLButtonElement, question.author);
  get("by").textContent = fill(t.by, { when: timeAgo(new Date(question.createdAt), new Date()) });
  get("state").textContent = question.isAnswered ? t.answered : t.open;
  get("state").toggleAttribute("data-answered", question.isAnswered);
  get("replies").textContent = question.replies ? plural(question.replies, t.replies) : t.replies.zero;
  item.firstElementChild!.classList.add(`turn-${Math.min(i + 1, 9)}`);
  list.append(item);
}

async function load(next?: string) {
  const mine = (latest += 1);
  const wanted = filter();
  if (!next) {
    const query = new URLSearchParams({ ...(wanted.words && { q: wanted.words }), ...(wanted.caseId && { case: wanted.caseId }), ...(wanted.waiting && { waiting: "1" }) }).toString();
    history.replaceState(null, "", links.community + (query && `?${query}`));
    one<HTMLAnchorElement>("[data-ask-link]").href = links.ask + (wanted.caseId && `?case=${wanted.caseId}`);
  }
  try {
    const { questions, next: after } = await getQuestions(wanted, next);
    if (mine !== latest) return; // Someone changed the filter in the meantime.
    if (!next) list.replaceChildren();
    questions.forEach(draw);
    cursor = after;
    more.hidden = !after;
    const n = list.childElementCount;
    const filtered = wanted.words || wanted.caseId || wanted.waiting;
    found.textContent = n ? plural(n, t.found) : "";
    one("[data-nothing]").hidden = n > 0;
    one("[data-nothing-title]").textContent = filtered ? t.none : t.empty;
    one("[data-nothing-body]").textContent = filtered ? t.noneBody : t.emptyBody;
    one("[data-trouble]").hidden = true;
  } catch {
    if (mine !== latest) return;
    if (!next) list.replaceChildren();
    found.textContent = "";
    more.hidden = true;
    one("[data-nothing]").hidden = true;
    one("[data-trouble]").hidden = false;
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  void load();
});
for (const name of ["case", "waiting"]) field(name).addEventListener("change", () => void load());
// The little x in a search box empties it without submitting.
field("q").addEventListener("search", () => field("q").value || void load());
more.addEventListener("click", () => void whileWorking(more, () => load(cursor ?? undefined)));
one("[data-retry]").addEventListener("click", () => void load());

const start = new URLSearchParams(location.search);
field("q").value = start.get("q") ?? "";
field("case").value = start.get("case") ?? "";
if (!field("case").value) field("case").value = "";
field("case").dispatchEvent(new Event("sync"));
field("waiting").checked = start.has("waiting");
void getMe().then(
  (me) => {
    showAccount(me);
    iAm(me.username);
    one("[data-admin-link]").hidden = me.role !== "admin";
  },
  () => {},
);
await load();
