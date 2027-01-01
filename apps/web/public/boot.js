// Runs before anything is drawn, so the opening screen never pops up over a page you can already see.
// Once per visit, and never for people who'd rather not have motion.
try {
  if (!sessionStorage.getItem("yard-open") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.documentElement.dataset.opening = "";
    document.documentElement.dataset.arriving = "";
  }
} catch {
  // Without storage we can't tell if you've seen it, so you don't get it.
}
