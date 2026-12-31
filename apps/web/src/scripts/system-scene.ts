// The drawing of the running system. A visitor walks the cable, and turns back where it's unplugged.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms: number) => new Promise((done) => setTimeout(done, calm.matches ? 0 : ms));

export function systemScene(scene: HTMLElement) {
  const one = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const wireIn = one<SVGPathElement>("[data-wire=in]");
  const cable = one<SVGPathElement>("[data-cable]");
  const plug = one("[data-plug]");
  const visitor = one("[data-visitor]");
  let busy = false;

  /** 0 is lying on the ground, 1 is in the database's socket. */
  function setPlug(t: number) {
    const curve = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c;
    const x = curve(692, 690, 740);
    const y = curve(250, 120, 196);
    cable.setAttribute("d", `M608 192C${632 + 14 * t} ${262 - 20 * t} ${x - 62} ${y + 16 + 34 * t} ${x - 18} ${y}`);
    plug.setAttribute("transform", `translate(${x} ${y}) rotate(${16 * (1 - t)})`);
  }

  function run(ms: number, step: (t: number) => void) {
    if (calm.matches) {
      step(1);
      return Promise.resolve();
    }
    return new Promise<void>((done) => {
      const start = performance.now();
      const frame = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / ms));
        step(t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
        if (t < 1) requestAnimationFrame(frame);
        else done();
      };
      requestAnimationFrame(frame);
    });
  }

  function walk(path: SVGPathElement, ms: number, back = false) {
    const length = path.getTotalLength();
    return run(ms, (t) => {
      const { x, y } = path.getPointAtLength(length * (back ? 1 - t : t));
      visitor.setAttribute("transform", `translate(${x} ${y - 20})`);
    });
  }

  function flash(name: string) {
    scene.classList.remove(name);
    void scene.offsetWidth;
    scene.classList.add(name);
  }

  setPlug(0);
  scene.dataset.screen = "idle";

  return {
    /** Shows it fixed or broken, without any animation. */
    set(fixed: boolean) {
      setPlug(fixed ? 1 : 0);
      scene.dataset.screen = fixed ? "ok" : "idle";
    },
    async plugIn() {
      await run(1000, setPlug);
      flash("joined");
    },
    /** False if someone is already on the way. */
    async visit(fixed: boolean) {
      if (busy) return false;
      busy = true;
      scene.dataset.screen = "idle";
      visitor.classList.remove("sad");
      visitor.classList.add("out");
      await walk(wireIn, 750);
      await wait(160);
      await walk(cable, 650);
      flash(fixed ? "asked" : "bump");
      visitor.classList.toggle("sad", !fixed);
      await wait(420);
      await walk(cable, 480, true);
      await walk(wireIn, 600, true);
      visitor.classList.remove("out");
      scene.dataset.screen = fixed ? "ok" : "error";
      busy = false;
      return true;
    },
  };
}
