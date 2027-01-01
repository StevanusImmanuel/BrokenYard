// What people reported, and what to do about it. Only shows up for admins.
import type { Decision, ReportedPost, ReportReason } from "contract";
import en from "../i18n/en.json";
import { ApiError, decide, deletePost, getMe, getOverview, getReports, getSuspended, setSuspended } from "../lib/api";
import { fill, timeAgo } from "../lib/bench";
import { whileWorking } from "../lib/dom";
import { links } from "../lib/links";
import { markdown } from "../lib/markdown";
import { showAccount } from "./account";
import { opensPass } from "./pass-dialog";

type Tab = "waiting" | "done" | "people";

const t = en.moderation;
const page = document.querySelector<HTMLElement>("[data-moderation]")!;
const one = <T extends HTMLElement>(selector: string, inside: ParentNode = page) => inside.querySelector<T>(selector)!;
const tabs = [...page.querySelectorAll<HTMLElement>("[data-tab]")];
const list = one("[data-posts]");
const more = one("[data-more]");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const ago = (date: string) => timeAgo(new Date(date), new Date());
let tab: Tab = "waiting";
let cursor: string | null = null;
let latest = 0;

const explain = (problem: unknown) => {
  const code = problem instanceof ApiError ? problem.code : undefined;
  return code === "NOT_ALLOWED" ? t.notAllowed : code === "SIGN_IN_REQUIRED" ? en.settings.errors.SIGN_IN_REQUIRED : t.failed;
};
const copyOf = (name: string) => one<HTMLTemplateElement & HTMLElement>(`template[data-${name}]`).content.cloneNode(true) as DocumentFragment;

/** Says what just happened, with a way to take it back. */
function tell(what: string, undo?: () => Promise<unknown>) {
  one("[data-did]").hidden = !what;
  one("[data-did-what]").textContent = what;
  const old = one("[data-undo]");
  const button = old.cloneNode(true) as HTMLElement;
  old.replaceWith(button);
  button.hidden = !undo;
  button.addEventListener("click", () =>
    void whileWorking(button, async () => {
      try {
        await undo?.();
        tell("");
        await refresh();
        tabs.find((el) => el.dataset.tab === tab)!.focus();
      } catch (problem) {
        tell(explain(problem));
      }
    }),
  );
}

async function count() {
  try {
    const numbers = await getOverview();
    for (const el of page.querySelectorAll<HTMLElement>("[data-number]")) el.textContent = String(numbers[el.dataset.number as keyof typeof numbers]);
  } catch {
    // The numbers are extra. The list says so if something's really wrong.
  }
}

const sure = one<HTMLDialogElement & HTMLElement>("[data-sure]");
let onSure = () => Promise.resolve();
one("[data-never]").addEventListener("click", () => sure.close());
one("[data-go]").addEventListener("click", (e) =>
  void whileWorking(e.currentTarget as HTMLElement, async () => {
    try {
      await onSure();
    } catch (problem) {
      one("[data-sure-says]").textContent = explain(problem);
    }
  }),
);
/** Asks first, for the things that hurt. */
function ask(words: { heading: string; body: string; go: string; going: string }, job: () => Promise<void>) {
  one("#sure").textContent = words.heading;
  one("[data-sure-body]").textContent = words.body;
  one("[data-sure-says]").textContent = "";
  one("[data-go]").textContent = words.go;
  one("[data-go]").dataset.going = words.going;
  onSure = job;
  sure.showModal();
}

function drawPost(post: ReportedPost) {
  const part = copyOf("post");
  const el = part.firstElementChild as HTMLElement;
  const get = <T extends HTMLElement>(name: string) => one<T>(`[data-${name}]`, el);
  const { targetType, targetId, author } = post;
  const name = author?.displayName ?? en.community.deleted;
  const urgent = post.reasons.secret !== undefined && !post.decidedAt;
  get("urgent").hidden = get("urgent-strip").hidden = !urgent;
  for (const [reason, n] of Object.entries(post.reasons)) {
    const chip = document.createElement("span");
    chip.className = "reason";
    chip.textContent = fill(t.count, { reason: t.reasons[reason as ReportReason], n });
    get("reasons").append(chip);
  }
  get("outcome").hidden = !post.decidedAt;
  get("outcome").textContent = post.isHidden ? t.wasHidden : t.wasKept;
  get("reported").textContent = fill(t.reported, { when: ago(post.reportedAt) });
  get("body").append(...markdown(post.body));
  get("body").setAttribute("aria-label", t.types[targetType]);
  get("body").setAttribute("role", "group");
  get("type").textContent = t.types[targetType];
  get("who").textContent = author ? `${name} (@${author.username})` : name;
  opensPass(get<HTMLButtonElement>("who"), author);
  get("by").textContent = fill(t.by, { when: ago(post.createdAt) });
  get("suspended").hidden = !post.isSuspended;
  const link = get<HTMLAnchorElement>("question");
  link.textContent = fill(t.inQuestion, { title: post.questionTitle });
  link.href = links.question(post.questionId);

  get("hide").hidden = get("keep").hidden = post.decidedAt !== null;
  get("reopen").hidden = post.decidedAt === null;
  get("suspend").hidden = !author || author.isAdmin || post.isSuspended;
  get("suspend").textContent = fill(t.suspend, { name });
  get("suspend").addEventListener("click", () => {
    if (!author) return;
    const { username } = author;
    ask({ ...t.sure, heading: fill(t.sure.heading, { name }) }, async () => {
      await setSuspended(username, true);
      sure.close();
      tell(fill(t.did.suspended, { name }), () => setSuspended(username, false));
      await refresh();
    });
  });
  /** Stamps it and takes it off the list. */
  const leave = async (stamp: string, as: string) => {
    get("stamp").textContent = stamp;
    el.dataset.as = as;
    el.classList.add("leaving");
    await new Promise((done) => setTimeout(done, calm.matches ? 0 : 950));
    await refresh();
    // The button you pressed is gone, so carry on from what's next.
    (list.querySelector<HTMLElement>("button:not([hidden])") ?? one("#panel")).focus();
  };
  get("remove").addEventListener("click", () =>
    ask({ heading: t.sureDelete.heading[targetType], body: t.sureDelete.body[targetType], go: t.sureDelete.go, going: t.sureDelete.going }, async () => {
      await deletePost(targetType, targetId);
      sure.close();
      tell(t.did.delete);
      await leave(t.wasDeleted, "hide");
    }),
  );

  for (const choice of ["hide", "keep", "reopen"] as const satisfies Decision["decision"][]) {
    get(choice).addEventListener("click", () =>
      void whileWorking(get(choice), async () => {
        try {
          await decide({ targetType, targetId, decision: choice });
        } catch (problem) {
          get("says").textContent = explain(problem);
          return;
        }
        const back = choice === "reopen" ? (post.isHidden ? "hide" : "keep") : "reopen";
        tell(t.did[choice], () => decide({ targetType, targetId, decision: back }));
        await leave({ hide: t.wasHidden, keep: t.wasKept, reopen: t.tabs.waiting }[choice], choice);
      }),
    );
  }
  return el;
}

function drawPerson({ username, displayName, since }: { username: string; displayName: string; since: string }) {
  const el = copyOf("person").firstElementChild as HTMLElement;
  const who = one<HTMLButtonElement>("[data-name]", el);
  who.textContent = displayName;
  opensPass(who, { username, displayName });
  one("[data-username]", el).textContent = `@${username}`;
  one("[data-since]", el).textContent = fill(t.since, { when: ago(since) });
  const lift = one("[data-lift]", el);
  lift.addEventListener("click", () =>
    void whileWorking(lift, async () => {
      try {
        await setSuspended(username, false);
        tell(fill(t.did.active, { name: displayName }), () => setSuspended(username, true));
        await refresh();
      } catch (problem) {
        one("[data-says]", el).textContent = explain(problem);
      }
    }),
  );
  return el;
}

async function load(next?: string) {
  const mine = (latest += 1);
  const wanted = tab;
  try {
    let drawn: HTMLElement[];
    let after: string | null = null;
    if (wanted === "people") drawn = (await getSuspended()).people.map(drawPerson);
    else {
      const reports = await getReports(wanted, next);
      drawn = reports.posts.map(drawPost);
      after = reports.next;
    }
    if (mine !== latest) return; // Another tab was opened in the meantime.
    if (next) list.append(...drawn);
    else list.replaceChildren(...drawn);
    cursor = after;
    more.hidden = !after;
    one("[data-none]").hidden = list.childElementCount > 0;
    one("[data-none-title]").textContent = t.none[wanted][0] ?? "";
    one("[data-none-body]").textContent = t.none[wanted][1] ?? "";
    one("[data-trouble]").hidden = true;
  } catch {
    if (mine !== latest) return;
    list.replaceChildren();
    more.hidden = true;
    one("[data-none]").hidden = true;
    one("[data-trouble]").hidden = false;
  }
  one("[data-loading]").hidden = true;
}
const refresh = () => Promise.all([load(), count()]);

function openTab(name: Tab) {
  tab = name;
  for (const el of tabs) {
    const on = el.dataset.tab === name;
    el.setAttribute("aria-selected", String(on));
    el.tabIndex = on ? 0 : -1;
  }
  one("#panel").setAttribute("aria-labelledby", `tab-${name}`);
  history.replaceState(null, "", links.moderation + (name === "waiting" ? "" : `?show=${name}`));
}
for (const el of tabs) {
  el.addEventListener("click", () => {
    openTab(el.dataset.tab as Tab);
    tell("");
    void refresh();
  });
  el.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(el) + step + tabs.length) % tabs.length]!;
    next.focus();
    next.click();
  });
}
more.addEventListener("click", () => void whileWorking(more, () => load(cursor ?? undefined)));
one("[data-retry]").addEventListener("click", () => void refresh());

const me = await getMe().catch(() => undefined);
if (me && me.role !== "admin") location.replace(links.forbidden);
else {
  if (me) showAccount(me);
  page.hidden = false;
  const show = new URLSearchParams(location.search).get("show");
  if (show === "done" || show === "people") openTab(show);
  await refresh();
}
