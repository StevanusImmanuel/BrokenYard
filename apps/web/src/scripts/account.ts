// The account menu. The page that loads your account calls showAccount.
import type { Me } from "contract";
import { signOut } from "../lib/api";
import { fill, initials } from "../lib/bench";
import { links } from "../lib/links";

const account = document.querySelector<HTMLElement>("[data-account]")!;
const find = <T extends HTMLElement>(name: string) => account.querySelector<T>(`[data-${name}]`)!;
const button = find<HTMLButtonElement>("menu-button");
const menu = find("menu");
const out = find<HTMLButtonElement>("sign-out");
const failed = find("sign-out-failed");

export function showAccount({ displayName, username, role, reportsWaiting }: Me) {
  find("who").textContent = username;
  find("admin").hidden = role !== "admin";
  find("dot").hidden = reportsWaiting === 0;
  find("waiting").textContent = reportsWaiting ? fill(find("waiting").dataset.text ?? "", { n: reportsWaiting }) : "";
  const name = displayName.trim() || username;
  find("initials").textContent = initials(name);
  find("name").textContent = name;
  find("username").textContent = fill(find("username").dataset.text ?? "", { username });
  account.hidden = false;
}

function toggle(open: boolean) {
  menu.hidden = !open;
  button.setAttribute("aria-expanded", String(open));
}
button.addEventListener("click", () => toggle(menu.hidden !== false));
document.addEventListener("pointerdown", (e) => {
  if (!account.contains(e.target as Node)) toggle(false);
});
account.addEventListener("focusout", (e) => {
  if (e.relatedTarget && !account.contains(e.relatedTarget as Node)) toggle(false);
});
account.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || menu.hidden) return;
  toggle(false);
  button.focus();
});

const label = out.textContent;
out.addEventListener("click", async () => {
  if (out.getAttribute("aria-disabled") === "true") return;
  out.setAttribute("aria-disabled", "true");
  out.textContent = out.dataset.going ?? label;
  failed.textContent = "";
  try {
    await signOut();
    location.replace(links.home);
  } catch {
    out.removeAttribute("aria-disabled");
    out.textContent = label;
    failed.textContent = failed.dataset.text ?? "";
  }
});
