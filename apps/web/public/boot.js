// Runs before anything is drawn, so the opening screen never pops up over a page you can already see.
// Once per visit, and never for people who'd rather not have motion.
try {
  if (!document.documentElement.dataset.start && !sessionStorage.getItem("yard-open") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.documentElement.dataset.opening = "";
    document.documentElement.dataset.arriving = "";
  }
} catch {
  // Without storage we can't tell if you've seen it, so you don't get it.
}

// /about is the front page, opened further down. Don't flash the top of it on the way there.
if (document.documentElement.dataset.start && performance.getEntriesByType("navigation")[0]?.type === "navigate") document.documentElement.dataset.jumping = "";
