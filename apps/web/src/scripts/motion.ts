// Small pieces the drawings on the case page share.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

export const wait = (ms: number) => new Promise((done) => setTimeout(done, calm.matches ? 0 : ms));

/** Calls `step` with 0 to 1, slow at both ends. Jumps to the end for people who don't want motion. */
export function run(ms: number, step: (t: number) => void) {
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

/** Moves someone along a cable, there or back. */
export const walker = (visitor: Element) => (path: SVGPathElement, ms: number, back = false) => {
  const length = path.getTotalLength();
  return run(ms, (t) => {
    const { x, y } = path.getPointAtLength(length * (back ? 1 - t : t));
    visitor.setAttribute("transform", `translate(${x} ${y - 20})`);
  });
};

/** What the case page asks of a drawing, whatever it plays. */
export interface Scene {
  /** Shows it fixed or broken, without any animation. */
  set(fixed: boolean): void;
  /** The moment it gets fixed. */
  fix(): Promise<void>;
  /** Plays what happens when someone uses it. False if it's already playing. */
  play(fixed: boolean): Promise<boolean>;
}
