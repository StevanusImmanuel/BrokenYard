// The error pages: replay the scene, try again, copy the error ID, and dig up the yard on 404.
const page = document.querySelector<HTMLElement>("[data-error]")!;
const scene = document.querySelector<HTMLElement>("[data-scene]")!;
const cord = document.querySelector<HTMLElement>("[data-cord]");
const dog = scene.querySelector<HTMLElement>("[data-grep]");
const GIVE_UP_MS = 10_000;

const pull = (part: number) => cord?.style.setProperty("--pulled", String(part));
pull(0.35);

function replay() {
  scene.classList.remove("run");
  // Reading the layout makes the browser notice the class is gone, so the animations start over.
  void scene.offsetWidth;
  scene.classList.add("run");
}
scene.addEventListener("click", (e) => {
  if (!(e.target as Element).closest("button")) replay();
});

/** The page counts as fixed only if it loads and isn't one of these error pages again. */
async function isBack() {
  try {
    const reply = await fetch(location.href, { cache: "no-store", signal: AbortSignal.timeout(GIVE_UP_MS) });
    return reply.ok && !(await reply.text()).includes("data-error=");
  } catch {
    return false;
  }
}

const retry = document.querySelector<HTMLButtonElement>("[data-retry]");
const still = document.querySelector<HTMLElement>("[data-still]");
if (retry && still) {
  const label = retry.textContent;
  let trying = false;
  retry.addEventListener("click", async () => {
    if (trying) return;
    trying = true;
    retry.setAttribute("aria-disabled", "true");
    retry.textContent = retry.dataset.trying ?? label;
    still.textContent = "";
    pull(0.8);
    replay();
    const [back] = await Promise.all([isBack(), new Promise((done) => setTimeout(done, 700))]);
    if (back) {
      pull(1);
      location.reload();
      return;
    }
    trying = false;
    retry.removeAttribute("aria-disabled");
    retry.textContent = label;
    still.textContent = still.dataset.still ?? "";
    pull(0.35);
  });
}

const id = page.dataset.requestId;
const copy = document.querySelector<HTMLButtonElement>("[data-copy]");
if (id && copy) {
  document.querySelector("[data-id]")!.textContent = id;
  const label = copy.textContent;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(id);
    } catch {
      return; // The ID is on screen to select by hand.
    }
    copy.textContent = copy.dataset.copied ?? label;
    setTimeout(() => (copy.textContent = label), 2000);
  });
}

const spots = [...document.querySelectorAll<HTMLElement>("[data-find]")];
const said = document.querySelector<HTMLElement>("[data-done]");
for (const spot of spots) {
  spot.addEventListener("click", () => {
    if (!said || spot.classList.contains("dug")) return;
    const find = spot.dataset.find ?? "";
    spot.classList.add("dug");
    spot.setAttribute("aria-disabled", "true");
    spot.setAttribute("aria-label", find);
    const finished = spots.every((one) => one.classList.contains("dug"));
    said.textContent = finished ? `${find} ${said.dataset.done}` : find;
    if (!dog) return;
    dog.dataset.rest = finished ? "happy" : "puzzled";
    dog.dataset.mood = finished ? "happy" : "sniffing";
    if (!finished) setTimeout(() => (dog.dataset.mood = dog.dataset.rest), 900);
  });
}

// Keeps this file its own module, so its names stay private.
export {};
