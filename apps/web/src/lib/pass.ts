// Fills in a yard pass: yours in Settings, or anyone's in the community.
import type { Pass } from "contract";
import en from "../i18n/en.json";
import { fill, initials } from "./bench";

const t = en.pass;
const month = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
const CASES = en.landing.cases.levels.flatMap((level) => level.titles).length;

export function drawPass(pass: HTMLElement, { username, displayName, bio, photo, joinedAt, isAdmin, solved, bestAnswers }: Pass) {
  const one = <T extends HTMLElement>(selector: string) => pass.querySelector<T>(selector)!;
  const face = one<HTMLImageElement>("[data-photo]");
  const letters = one("[data-pass-initials]");
  const show = (hasPhoto: boolean) => {
    face.hidden = !hasPhoto;
    letters.hidden = hasPhoto;
  };
  letters.textContent = initials(displayName || username);
  if (face.getAttribute("src") !== photo) {
    show(false);
    // Without a picture, or when it doesn't load, the letters stay.
    face.onload = () => show(true);
    face.onerror = () => show(false);
    if (photo) face.src = photo;
    else face.removeAttribute("src");
  }
  one("[data-shown-name]").textContent = displayName || username;
  one("[data-shown-username]").textContent = `@${username}`;
  one("[data-pass-admin]").hidden = !isAdmin;
  one("[data-shown-bio]").textContent = bio || t.noBio;
  one("[data-fact=since]").textContent = month.format(new Date(joinedAt));
  one("[data-fact=solved]").textContent = fill(t.of, { n: solved, total: CASES });
  one("[data-fact=helped]").textContent = String(bestAnswers);
}
