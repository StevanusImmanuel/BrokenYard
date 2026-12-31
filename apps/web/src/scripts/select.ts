// Our own dropdowns. The keys work the way people know from a normal select.
for (const root of document.querySelectorAll<HTMLElement>("[data-select]")) {
  const native = root.querySelector("select")!;
  const box = root.querySelector<HTMLButtonElement>("[role=combobox]")!;
  const list = root.querySelector<HTMLElement>("[role=listbox]")!;
  const options = [...list.querySelectorAll<HTMLElement>("[role=option]")];
  const label = document.querySelector<HTMLLabelElement>(`label[for="${native.id}"]`);
  let at = 0;
  let typed = "";
  let typedAt = 0;

  /** Shows what the select underneath holds. */
  function sync() {
    at = Math.max(0, native.selectedIndex);
    options.forEach((option, i) => option.setAttribute("aria-selected", String(i === at)));
    box.querySelector("[data-picked]")!.textContent = native.options[at]?.textContent ?? "";
  }
  function highlight(i: number) {
    at = Math.min(options.length - 1, Math.max(0, i));
    options.forEach((option, n) => option.classList.toggle("on", n === at));
    box.setAttribute("aria-activedescendant", options[at]!.id);
    options[at]!.scrollIntoView({ block: "nearest" });
  }
  function open() {
    list.hidden = false;
    box.setAttribute("aria-expanded", "true");
    const { top, bottom } = box.getBoundingClientRect();
    list.classList.toggle("up", innerHeight - bottom < list.offsetHeight + 12 && top - 70 > list.offsetHeight);
    highlight(native.selectedIndex);
  }
  function close() {
    list.hidden = true;
    box.setAttribute("aria-expanded", "false");
    box.removeAttribute("aria-activedescendant");
    sync();
  }
  function pick(i: number) {
    const changed = native.selectedIndex !== i;
    native.selectedIndex = i;
    close();
    if (changed) native.dispatchEvent(new Event("change", { bubbles: true }));
  }
  /** Typing jumps to the next option that has a word starting with it. */
  function jump(letter: string) {
    typed = Date.now() - typedAt > 700 ? letter : typed + letter;
    typedAt = Date.now();
    const from = typed.length === 1 ? at + 1 : at;
    const order = options.map((_, i) => (from + i) % options.length);
    const hit = order.find((i) => ` ${options[i]!.textContent.trim().toLowerCase().replace(/\s+/g, " ")}`.includes(` ${typed.toLowerCase()}`));
    if (hit !== undefined) highlight(hit);
  }

  box.addEventListener("click", () => (list.hidden ? open() : close()));
  box.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey) return;
    const isOpen = !list.hidden;
    const letter = e.key.length === 1 && (e.key !== " " || (isOpen && typed && Date.now() - typedAt < 700));
    if (letter) {
      if (!isOpen) open();
      jump(e.key);
    } else if (!isOpen) {
      if (!["ArrowDown", "ArrowUp", "Enter", " ", "Home", "End"].includes(e.key)) return;
      open();
      if (e.key === "Home") highlight(0);
      if (e.key === "End") highlight(options.length - 1);
    } else if (e.key === "Tab") {
      pick(at);
      return; // And let the focus move on.
    } else if (e.key === "Enter" || e.key === " ") pick(at);
    else if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") highlight(at + 1);
    else if (e.key === "ArrowUp") highlight(at - 1);
    else if (e.key === "Home") highlight(0);
    else if (e.key === "End") highlight(options.length - 1);
    else return;
    e.preventDefault();
  });
  box.addEventListener("blur", () => list.hidden || close());
  // Keeps the focus on the box, so clicking an option doesn't count as leaving.
  list.addEventListener("mousedown", (e) => e.preventDefault());
  list.addEventListener("mousemove", (e) => {
    const i = options.indexOf((e.target as Element).closest<HTMLElement>("[role=option]")!);
    if (i >= 0 && i !== at) highlight(i);
  });
  list.addEventListener("click", (e) => {
    const i = options.indexOf((e.target as Element).closest<HTMLElement>("[role=option]")!);
    if (i >= 0) pick(i);
  });
  // A script that sets the value says so with this.
  native.addEventListener("sync", sync);

  if (label) label.htmlFor = box.id;
  native.hidden = true;
  box.hidden = false;
  sync();
}

// Keeps this file its own module, so its names stay private.
export {};
