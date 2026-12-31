import { fill } from "./bench";

export type Values = Record<string, string | number>;

/** Writes the values into every text inside that asks for them. */
export function write(inside: ParentNode, values: Values) {
  for (const el of inside.querySelectorAll<HTMLElement>("[data-fill]")) el.textContent = fill(el.dataset.fill ?? "", values);
}

/** Starts a CSS animation over, even when it already ran. */
export function replay(el: HTMLElement, name: string) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/** Text with `code` in backticks, as nodes. Nothing in it is ever read as HTML. */
export function rich(text: string) {
  return text.split("`").map((part, i) => {
    if (i % 2 === 0) return part;
    const code = document.createElement("code");
    code.textContent = part;
    return code;
  });
}

/** Copy buttons: data-copy holds the text, or a selector for the element that has it. */
export function copyButtons(inside: ParentNode) {
  for (const button of inside.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
    const label = button.textContent;
    button.addEventListener("click", async () => {
      const from = button.dataset.copy;
      const text = from === "address" ? location.origin + location.pathname : (from && inside.querySelector(from)?.textContent) || "";
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        return; // It's on screen to select by hand.
      }
      button.textContent = button.dataset.copied ?? label;
      setTimeout(() => (button.textContent = label), 2000);
    });
  }
}

/** Runs a button's job once at a time, and shows that it's working. */
export async function whileWorking(button: HTMLElement, job: () => Promise<void>) {
  if (button.getAttribute("aria-disabled") === "true") return;
  const label = button.textContent;
  button.setAttribute("aria-disabled", "true");
  button.textContent = button.dataset.going ?? label;
  await job();
  button.removeAttribute("aria-disabled");
  button.textContent = label;
}
