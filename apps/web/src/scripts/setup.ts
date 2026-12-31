// Setup: picks your system for you, and points the way back to the case you came from.
import { getMeIfSignedIn } from "../lib/api";
import { copyButtons } from "../lib/dom";
import { showAccount } from "./account";

const page = document.querySelector<HTMLElement>("[data-setup]")!;
const device = navigator.userAgent;
// Phones say Linux or Mac too, and they can't run this anyway.
const system = /Android|iPhone|iPad/.test(device) ? "windows" : /Mac OS X/.test(device) ? "macos" : /Linux|X11/.test(device) ? "linux" : "windows";
page.querySelector<HTMLInputElement>(`[value=${system}]`)!.checked = true;

const from = new URLSearchParams(location.search).get("from");
const cases = JSON.parse(page.dataset.back ?? "[]") as { slug: string; label: string; href: string }[];
const back = cases.find((one) => one.slug === from);
if (back) {
  for (const link of page.querySelectorAll<HTMLAnchorElement>("[data-return]")) {
    link.href = back.href;
    link.querySelector("[data-label]")!.textContent = back.label;
  }
}

copyButtons(page);
const me = await getMeIfSignedIn();
if (me) showAccount(me);
