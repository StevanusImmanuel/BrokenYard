export interface Solve {
  caseId: string;
  hintsOpened: number;
  gaveUp: boolean;
}

/** Done without opening a hint or looking at the answer. */
export const withoutPeeking = ({ hintsOpened, gaveUp }: Pick<Solve, "hintsOpened" | "gaveUp">) => hintsOpened === 0 && !gaveUp;

const BASICS = ["01", "02", "03", "04", "05", "06", "07"];
const MIDDLE = ["08", "09", "10", "11", "12", "13", "14", "15"];
const HARDEST = ["16", "17", "18", "19", "20"];
const all = (ids: string[]) => (solves: Solve[]) => ids.every((id) => solves.some((one) => one.caseId === id));

/** In the order they come down when you earn more than one. */
const rules = {
  "first-bolt": (solves: Solve[]) => solves.length >= 1,
  "hands-dirty": (solves: Solve[]) => solves.length >= 5,
  "halfway-there": (solves: Solve[]) => solves.length >= 10,
  "basics-done": all(BASICS),
  "past-the-middle": all(MIDDLE),
  "night-shift": all(HARDEST),
  "workshop-chief": all([...BASICS, ...MIDDLE, ...HARDEST]),
  "no-peeking": (solves: Solve[]) => solves.filter(withoutPeeking).length >= 5,
  "good-neighbor": (_: Solve[], bestAnswers: number) => bestAnswers >= 3,
};

export type BadgeId = keyof typeof rules;
export const badgeIds = Object.keys(rules) as [BadgeId, ...BadgeId[]];

export function earnedBadges(solves: Solve[], bestAnswers = 0) {
  return badgeIds.filter((id) => rules[id](solves, bestAnswers));
}
