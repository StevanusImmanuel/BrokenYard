// The opening screen. Follows what's really loading, but never rushes past faster than Grep can run.
const root = document.documentElement;
const cover = document.querySelector<HTMLElement>("[data-opening-screen]");

const RUN = 2300;
/** However slow the connection is, nobody waits longer than this. */
const MOST = 5000;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

if (cover && root.hasAttribute("data-opening")) {
  const one = <T extends HTMLElement>(selector: string) => cover.querySelector<T>(selector)!;
  const letters = [...cover.querySelectorAll("[data-letter]")];
  const lamps = [...cover.querySelectorAll<SVGElement>("[data-lamp]")];
  const lines = JSON.parse(cover.dataset.lines ?? "[]") as string[];
  const hop = one("[data-hop]");
  const bird = one("[data-bird]");
  /** How far along he meets each piece of scrap. Small screens only have room for one. */
  const scrap = [0.25, 0.5, 0.75].filter((_, i) => one(`.scrap-${i}`).getBoundingClientRect().width > 0);
  const reach = scrap.length === 1 ? 0.2 : 0.085;
  const images = [...document.images].filter((image) => image.loading !== "lazy" && !cover.contains(image));
  const started = performance.now();
  let fonts = false;
  let skipped = false;
  let shown = 0;
  void document.fonts.ready.then(() => (fonts = true));

  const loaded = () => (document.readyState === "complete" ? 1 : (images.filter((image) => image.complete).length + Number(fonts)) / (images.length + 1));

  function draw(done: number) {
    cover!.style.setProperty("--done", done.toFixed(4));
    one("[data-percent]").textContent = `${Math.round(done * 100)}%`;
    one("[data-line]").textContent = lines[Math.min(lines.length - 1, Math.floor(done * (lines.length - 1)))] ?? "";

    // Small hops all the way, and a big one over whatever is lying there.
    const size = hop.offsetWidth;
    const near = scrap.map((at) => (done - at) / reach).find((d) => Math.abs(d) < 1);
    const up = near === undefined ? Math.abs(Math.sin(done * 40)) * size * 0.1 : (1 - near ** 2) * size * 0.66;
    hop.style.transform = done === 1 ? "" : `translateY(${(-up).toFixed(1)}px) rotate(${(near === undefined ? Math.sin(done * 40) * 4 : near * 13).toFixed(1)}deg)`;

    const passed = 4 + done * 84;
    for (const lamp of lamps) if (passed > (lamp.getBoundingClientRect().left / innerWidth) * 100) lamp.classList.add("on");

    // Cron takes the same way through the air, and is there first.
    const flown = Math.min(1, done / 0.86);
    const landed = flown === 1;
    bird.classList.toggle("flying", !landed);
    bird.style.transform = landed ? "" : `translate(${((flown - 1) * 96).toFixed(2)}vw, ${(-Math.sin(flown * Math.PI) * 5 + Math.sin(flown * 24) * 0.9).toFixed(2)}vh) scaleX(-1)`;
  }

  async function open() {
    try {
      sessionStorage.setItem("yard-open", "1");
    } catch {
      // Then it shows again next time.
    }
    cover!.classList.add("plugged");
    one("[data-runner] [data-mood]").dataset.mood = "happy";
    for (const [i, letter] of letters.entries()) setTimeout(() => letter.classList.add("lit"), skipped ? 0 : 90 + i * 45);
    if (!skipped) await wait(720);
    cover!.classList.add("morning");
    if (!skipped) await wait(900);
    cover!.classList.add("leaving");
    // The page can be used as soon as you can see it.
    cover!.style.pointerEvents = "none";
    for (const name of ways) removeEventListener(name, skip);
    root.removeAttribute("data-arriving");
    await wait(950);
    root.removeAttribute("data-opening");
  }
  const skip = () => (skipped = true);
  // Scrolling means you want to get on with it, too.
  const ways = ["click", "keydown", "wheel", "touchmove"] as const;
  for (const name of ways) addEventListener(name, skip, { passive: true });

  const frame = () => {
    const passed = performance.now() - started;
    const limit = passed > MOST || skipped ? 1 : Math.min(loaded(), passed / RUN);
    shown = skipped ? 1 : Math.min(limit, shown + 0.02);
    draw(shown);
    if (shown < 1) requestAnimationFrame(frame);
    else void open();
  };
  requestAnimationFrame(frame);
}
