// Asks the shop how its database is doing, and shows it: on the wires, in the lights and on the sign.
const { body } = document;
const status = document.querySelector("[data-status]");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const words = {
  fine: "Everything is talking to everything.",
  noDatabase: "The shop is up, but it can't reach its database.",
  noShop: "The shop itself stopped answering.",
};
function show(how) {
  if (status.textContent !== words[how]) status.textContent = words[how];
  body.classList.toggle("broken", how !== "fine");
}

let openSince;
let wasReplaced = false;
async function ask() {
  try {
    const reply = await fetch("/health", { cache: "no-store" });
    if (!reply.ok) return "noDatabase";
    const says = await reply.text();
    wasReplaced = openSince !== undefined && says !== openSince;
    openSince = says;
    return "fine";
  } catch {
    return "noShop";
  }
}

/** The shop or its products are back: lights on, then load the real page. */
async function open() {
  body.classList.add("back-on");
  document.querySelector("h1").textContent = "And we're back!";
  await wait(calm.matches ? 300 : 1200);
  location.reload();
}

async function watch() {
  for (;;) {
    if (!document.hidden) {
      const how = await ask();
      show(how);
      // One dot along the wires for every time it asked.
      body.classList.remove("beat");
      void body.offsetWidth;
      body.classList.add("beat");
      // After a redeploy, this page would still show what used to be there.
      if (how === "fine" && body.classList.contains("inside") && (body.classList.contains("dark") || wasReplaced)) return open();
    }
    await wait(3000);
  }
}
void watch();

// Miso keeps an eye on you, and the torch follows your pointer.
const pupils = document.querySelector(".pupils");
const room = document.querySelector(".dark .room");
const torch = document.querySelector(".torch");
addEventListener("pointermove", ({ clientX, clientY }) => {
  const box = pupils?.parentElement.getBoundingClientRect();
  if (box) {
    const angle = Math.atan2(clientY - box.top - box.height / 2, clientX - box.left - box.width / 2);
    pupils.setAttribute("transform", `translate(${(Math.cos(angle) * 5).toFixed(1)} ${(Math.sin(angle) * 3.5).toFixed(1)})`);
  }
  if (!room) return;
  const dark = torch.getBoundingClientRect();
  torch.style.setProperty("--x", `${clientX - dark.left}px`);
  torch.style.setProperty("--y", `${clientY - dark.top}px`);
});
