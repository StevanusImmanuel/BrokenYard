// The opening screen. Follows what's really loading, but never rushes past faster than Grep can run.
const root = document.documentElement;
const cover = document.querySelector<HTMLElement>("[data-opening-screen]");

const RUN = 1900;
/** However slow the connection is, nobody waits longer than this. */
const MOST = 5000;

if (cover && root.hasAttribute("data-opening")) {
  const one = <T extends HTMLElement>(selector: string) => cover.querySelector<T>(selector)!;
  const letters = [...cover.querySelectorAll("[data-letter]")];
  const lines = JSON.parse(cover.dataset.lines ?? "[]") as string[];
  const runner = one("[data-runner]");
  const images = [...document.images].filter((one) => one.loading !== "lazy" && !cover.contains(one));
  const started = performance.now();
  let fonts = false;
  let skipped = false;
  let shown = 0;
  void document.fonts.ready.then(() => (fonts = true));

  const loaded = () => (document.readyState === "complete" ? 1 : (images.filter((one) => one.complete).length + Number(fonts)) / (images.length + 1));

  function draw(done: number) {
    runner.style.setProperty("--done", done.toFixed(4));
    one("[data-percent]").textContent = `${Math.round(done * 100)}%`;
    one("[data-line]").textContent = lines[Math.min(lines.length - 1, Math.floor(done * lines.length))] ?? "";
    letters.forEach((letter, i) => letter.classList.toggle("lit", done >= (i + 1) / letters.length));
  }

  function open() {
    removeEventListener("keydown", skip);
    try {
      sessionStorage.setItem("yard-open", "1");
    } catch {
      // Then it shows again next time.
    }
    cover!.classList.add("plugged");
    runner.querySelector<HTMLElement>("[data-mood]")!.dataset.mood = "happy";
    setTimeout(
      () => {
        cover!.classList.add("up");
        // The page can be used as soon as you can see it.
        cover!.style.pointerEvents = "none";
        root.style.overflow = "auto";
        setTimeout(() => {
          root.removeAttribute("data-opening");
          root.style.overflow = "";
        }, 900);
      },
      skipped ? 0 : 650,
    );
  }
  const skip = () => (skipped = true);
  cover.addEventListener("click", skip);
  addEventListener("keydown", skip);

  const frame = () => {
    const passed = performance.now() - started;
    const limit = passed > MOST || skipped ? 1 : Math.min(loaded(), passed / RUN);
    shown = skipped ? 1 : Math.min(limit, shown + 0.02);
    draw(shown);
    if (shown < 1) requestAnimationFrame(frame);
    else open();
  };
  requestAnimationFrame(frame);
}
