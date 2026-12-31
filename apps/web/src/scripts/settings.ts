// Settings: your profile, with a live look at your pass, and deleting your account.
import type { ProfileEdit } from "contract";
import en from "../i18n/en.json";
import { ApiError, deleteAccount, getMe, saveProfile } from "../lib/api";
import { fill, initials } from "../lib/bench";
import { replay, whileWorking } from "../lib/dom";
import { showAccount } from "./account";

const t = en.settings;
const page = document.querySelector<HTMLElement>("[data-settings]")!;
const one = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
const form = one<HTMLFormElement>("[data-form]");
const name = one<HTMLInputElement>("#name");
const username = one<HTMLInputElement>("#username");
const bio = one<HTMLTextAreaElement>("#bio");
const note = one("[data-note]");
const save = one("[data-form] [type=submit]");
let saved = "";

const read = (): ProfileEdit => ({ displayName: name.value.trim(), username: username.value.trim(), bio: bio.value.trim() || null });
const isChanged = () => JSON.stringify(read()) !== saved;

function draw() {
  const now = read();
  one("[data-initials]").textContent = initials(now.displayName || now.username);
  one("[data-shown-name]").textContent = now.displayName || now.username;
  one("[data-shown-username]").textContent = `@${now.username}`;
  one("[data-shown-bio]").textContent = now.bio ?? t.noBio;
  one("[data-count]").textContent = fill(t.count, { n: bio.value.length, max: bio.maxLength });
  save.setAttribute("aria-disabled", String(!isChanged()));
}

function say(field: HTMLElement, problem = "") {
  one(`#${field.id}-says`).textContent = problem;
  if (problem) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
}

form.addEventListener("input", (e) => {
  if (e.target === username) {
    const at = username.selectionStart;
    username.value = username.value.toLowerCase();
    username.setSelectionRange(at, at);
  }
  if (e.target !== bio) say(e.target as HTMLElement);
  note.textContent = isChanged() ? t.unsaved : "";
  draw();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (save.getAttribute("aria-disabled") === "true") return;
  const edit = read();
  if (!edit.displayName) say(name, t.errors.name);
  if (!/^(?=.{3,30}$)[a-z\d]+(-[a-z\d]+)*$/.test(edit.username)) say(username, t.errors.username);
  const wrong = form.querySelector<HTMLElement>("[aria-invalid]");
  if (wrong) return wrong.focus();
  void whileWorking(save, async () => {
    note.textContent = "";
    try {
      showAccount(await saveProfile(edit));
      saved = JSON.stringify(edit);
      note.textContent = `✔ ${t.saved}`;
      replay(one(".pass"), "changed");
    } catch (problem) {
      const code = problem instanceof ApiError ? problem.code : undefined;
      if (code === "USERNAME_TAKEN") {
        say(username, t.errors.USERNAME_TAKEN);
        username.focus();
      } else note.textContent = code === "SIGN_IN_REQUIRED" ? t.errors.SIGN_IN_REQUIRED : t.errors.other;
    }
  }).then(draw);
});
addEventListener("beforeunload", (e) => {
  if (saved && isChanged()) e.preventDefault();
});

const sure = one<HTMLDialogElement & HTMLElement>("[data-sure]");
const word = one<HTMLInputElement>("#word");
const remove = one("[data-delete]");
one("[data-remove]").addEventListener("click", () => {
  word.value = "";
  remove.setAttribute("aria-disabled", "true");
  sure.showModal();
  word.focus();
});
one("[data-keep]").addEventListener("click", () => sure.close());
word.addEventListener("input", () => remove.setAttribute("aria-disabled", String(word.value.trim().toLowerCase() !== "delete")));
one("[data-delete-form]").addEventListener("submit", (e) => {
  e.preventDefault();
  if (remove.getAttribute("aria-disabled") === "true") return;
  void whileWorking(remove, async () => {
    const failed = one("[data-delete-failed]");
    failed.textContent = "";
    try {
      await deleteAccount();
      saved = "";
      one("[data-asking]").hidden = true;
      one("[data-gone]").hidden = false;
      one("[data-gone] h2").focus();
      // There's nothing to go back to, so the only way on is the front page.
      sure.addEventListener("cancel", (event) => event.preventDefault());
    } catch {
      failed.textContent = failed.dataset.text ?? "";
    }
  });
});

try {
  const me = await getMe();
  showAccount(me);
  name.value = me.displayName;
  username.value = me.username;
  bio.value = me.bio ?? "";
  saved = JSON.stringify(read());
  draw();
  one("[data-loading]").hidden = true;
  one("[data-ready]").hidden = false;
} catch {
  one("[data-loading]").textContent = t.trouble;
}
