// One question and its replies.
import type { Discussion, NewReport, Reply } from "contract";
import en from "../i18n/en.json";
import { acceptReply, ApiError, decide, deletePost, editPost, getMe, getQuestion, sendReply, sendReport } from "../lib/api";
import { fill, initials, timeAgo } from "../lib/bench";
import { whileWorking } from "../lib/dom";
import { links } from "../lib/links";
import { markdown } from "../lib/markdown";
import { showAccount } from "./account";
import { iAm, opensPass } from "./pass-dialog";

const t = en.community.question;
const page = document.querySelector<HTMLElement>("[data-question-page]")!;
const one = <T extends HTMLElement>(selector: string, inside: ParentNode = page) => inside.querySelector<T>(selector)!;
const about = JSON.parse(page.dataset.cases ?? "{}") as Record<string, { title: string; href: string }>;
const id = new URLSearchParams(location.search).get("id") ?? "";
/** Covers stay off once you've looked, also after the page is drawn again. */
const seen = new Set<string>();
let question: Discussion;
let isAdmin = false;

type Type = "discussion" | "reply";
type Post = Pick<Reply, "id" | "author" | "body" | "isHidden" | "hasSpoiler" | "createdAt" | "editedAt" | "isMine">;

function explain(problem: unknown) {
  const code = problem instanceof ApiError ? problem.code : undefined;
  return en.community.errors[code === "TOO_MANY_POSTS" || code === "SIGN_IN_REQUIRED" ? code : "other"];
}

const sure = one<HTMLDialogElement & HTMLElement>("[data-sure]");
let onDelete = () => Promise.resolve();
one("[data-keep]").addEventListener("click", () => sure.close());
one("[data-delete]").addEventListener("click", (e) =>
  void whileWorking(e.currentTarget as HTMLElement, async () => {
    try {
      await onDelete();
      sure.close();
    } catch (problem) {
      one("[data-sure-says]").textContent = explain(problem);
    }
  }),
);
function askToDelete(type: Type, isMine: boolean, job: () => Promise<void>) {
  const words = isMine ? t.sure : t.sureTheirs;
  one("#sure").textContent = type === "reply" ? words.reply : words.question;
  one("[data-sure-body]").textContent = type === "reply" ? words.replyBody : words.questionBody;
  one("[data-sure-says]").textContent = "";
  onDelete = job;
  sure.showModal();
}

const reporting = one<HTMLDialogElement & HTMLElement>("[data-reporting]");
let target: { type: Type; id: string; thanks: HTMLElement } | undefined;
one("[data-never]").addEventListener("click", () => reporting.close());
one("form", reporting).addEventListener("submit", (e) => {
  e.preventDefault();
  if (!target) return;
  const { type, id: targetId, thanks } = target;
  void whileWorking(one("[type=submit]", reporting), async () => {
    try {
      await sendReport({ targetType: type, targetId, reason: one<HTMLInputElement>("[name=reason]:checked", reporting).value as NewReport["reason"] });
      reporting.close();
      thanks.textContent = t.reporting.thanks;
      thanks.parentElement!.querySelector<HTMLElement>("[data-report]")!.hidden = true;
    } catch (problem) {
      one("[data-report-says]").textContent = explain(problem);
    }
  });
});

function draw(post: Post, type: Type) {
  const part = one<HTMLTemplateElement & HTMLElement>("[data-post]").content.cloneNode(true) as DocumentFragment;
  const el = part.firstElementChild as HTMLElement;
  const get = (name: string) => one(`[data-${name}]`, el);
  const name = post.author?.displayName ?? en.community.deleted;
  el.dataset.id = post.id;
  get("initials").textContent = post.author ? initials(name) : "?";
  get("name").textContent = name;
  opensPass(get("who") as HTMLButtonElement, post.author);
  get("when").textContent = timeAgo(new Date(post.createdAt), new Date()) + (post.editedAt ? `, ${t.edited}` : "");
  get("body").append(...markdown(post.body));

  get("admin-tag").hidden = !post.author?.isAdmin;
  get("hidden").hidden = !post.isHidden;
  get("hidden").textContent = isAdmin ? t.hiddenAdmin : t.hidden;

  const covered = post.hasSpoiler && !post.isMine && !post.isHidden && !seen.has(post.id);
  get("cover").hidden = !covered;
  get("body").hidden = covered || (post.isHidden && !isAdmin);
  get("show").addEventListener("click", () => {
    seen.add(post.id);
    get("cover").hidden = true;
    get("body").hidden = false;
    get("body").focus();
  });

  const best = type === "reply" && question.acceptedReplyId === post.id;
  get("best").hidden = !best;
  get("pick").hidden = type !== "reply" || !question.isMine || post.isMine || post.isHidden || question.acceptedReplyId !== null;
  get("unpick").hidden = !best || !question.isMine;
  get("remove").hidden = !post.isMine && !isAdmin;
  get("edit").hidden = !post.isMine || post.isHidden;
  get("report").hidden = post.isMine || post.isHidden || isAdmin;
  get("hide").hidden = !isAdmin;
  get("hide").textContent = post.isHidden ? t.putBack : t.hide;

  const change = (button: HTMLElement, job: () => Promise<unknown>) =>
    void whileWorking(button, async () => {
      try {
        await job();
        await load(post.id);
      } catch (problem) {
        get("says").textContent = explain(problem);
      }
    });
  get("pick").addEventListener("click", () => change(get("pick"), () => acceptReply(question.id, post.id)));
  get("unpick").addEventListener("click", () => change(get("unpick"), () => acceptReply(question.id, null)));
  get("hide").addEventListener("click", () => change(get("hide"), () => decide({ targetType: type, targetId: post.id, decision: post.isHidden ? "keep" : "hide" })));
  get("report").addEventListener("click", () => {
    target = { type, id: post.id, thanks: get("thanks") };
    one("[data-report-says]").textContent = "";
    reporting.showModal();
  });
  get("remove").addEventListener("click", () =>
    askToDelete(type, post.isMine, async () => {
      await deletePost(type, post.id);
      if (type === "reply") return load();
      location.replace(links.community);
    }),
  );

  const form = get("edit-form");
  const box = one<HTMLTextAreaElement>("textarea", form);
  const editing = (on: boolean) => {
    form.hidden = !on;
    get("body").hidden = on;
    get("edit").hidden = on;
    if (on) box.value = post.body;
    (on ? box : get("edit")).focus();
  };
  get("edit").addEventListener("click", () => editing(true));
  get("cancel").addEventListener("click", () => editing(false));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const says = get("edit-says");
    if (!box.value.trim()) return void (says.textContent = t.empty);
    void whileWorking(one("[type=submit]", form), async () => {
      try {
        await editPost(type, post.id, box.value.trim());
        await load(post.id);
      } catch (problem) {
        says.textContent = explain(problem);
      }
    });
  });
  return el;
}

function show(part: "ready" | "missing" | "trouble") {
  one("[data-loading]").hidden = true;
  for (const name of ["ready", "missing", "trouble"]) for (const el of page.querySelectorAll<HTMLElement>(`[data-${name}]`)) el.hidden = name !== part;
}

/** Gets the question and draws it. Moves to a post if you just changed or wrote it. */
async function load(focus?: string) {
  question = await getQuestion(id);
  document.title = question.title;
  one("[data-title]").textContent = question.title;
  const link = one<HTMLAnchorElement>("[data-about]");
  link.textContent = fill(t.aboutCase, { id: question.caseId, title: about[question.caseId]?.title ?? "" });
  link.href = about[question.caseId]?.href ?? links.cases;
  one("[data-asked]").replaceChildren(draw(question, "discussion"));
  // The one that worked goes first. The rest stay in the order people wrote them.
  const replies = question.replies.toSorted((a, b) => Number(b.id === question.acceptedReplyId) - Number(a.id === question.acceptedReplyId));
  one("[data-replies]").replaceChildren(
    ...replies.map((reply) => {
      const item = document.createElement("li");
      item.append(draw(reply, "reply"));
      return item;
    }),
  );
  one("[data-no-replies]").hidden = replies.length > 0;
  show("ready");
  const post = focus && [...page.querySelectorAll<HTMLElement>("[data-id]")].find((el) => el.dataset.id === focus);
  if (!post) return;
  post.classList.add("fresh");
  post.scrollIntoView({ block: "nearest" });
  post.focus({ preventScroll: true });
}

async function start() {
  try {
    await load();
  } catch (problem) {
    show(problem instanceof ApiError && problem.code === "NOT_FOUND" ? "missing" : "trouble");
  }
}
one("[data-retry]").addEventListener("click", () => void start());

const box = one<HTMLTextAreaElement>("#reply");
box.addEventListener("input", () => (one("#reply-says").textContent = ""));
one("[data-reply]").addEventListener("submit", (e) => {
  e.preventDefault();
  const says = one("#reply-says");
  if (!box.value.trim()) {
    says.textContent = t.empty;
    return box.focus();
  }
  void whileWorking(one("[data-reply] [type=submit]"), async () => {
    const spoiler = one<HTMLInputElement>("#spoiler");
    try {
      await sendReply(question.id, { body: box.value.trim(), hasSpoiler: spoiler.checked });
      box.value = "";
      spoiler.checked = false;
      const known = new Set(question.replies.map((reply) => reply.id));
      await load();
      const added = question.replies.findLast((reply) => reply.isMine && !known.has(reply.id));
      const post = [...page.querySelectorAll<HTMLElement>("[data-id]")].find((el) => el.dataset.id === added?.id);
      post?.classList.add("fresh");
      post?.scrollIntoView({ block: "nearest" });
      post?.focus({ preventScroll: true });
    } catch (problem) {
      says.textContent = explain(problem);
    }
  });
});
addEventListener("beforeunload", (e) => {
  if (box.value.trim()) e.preventDefault();
});

// Who you are decides which buttons show, so that comes first. The question still loads without it.
try {
  const me = await getMe();
  isAdmin = me.role === "admin";
  showAccount(me);
  iAm(me.username);
} catch {
  // The question itself says what went wrong.
}
if (id) await start();
else show("missing");
