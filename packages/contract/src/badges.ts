export interface Solve {
  caseId: string;
  hintsOpened: number;
  gaveUp: boolean;
}

/** Done without opening a hint or looking at the answer. */
export const withoutPeeking = ({ hintsOpened, gaveUp }: Pick<Solve, "hintsOpened" | "gaveUp">) => hintsOpened === 0 && !gaveUp;

const BASICS = ["01", "02", "03", "04", "05", "06", "07"];

/** In the order they come down when you earn more than one. The ones for harder cases come with those cases. */
const rules = {
  "first-bolt": (solves: Solve[]) => solves.length >= 1,
  "hands-dirty": (solves: Solve[]) => solves.length >= 5,
  "halfway-there": (solves: Solve[]) => solves.length >= 10,
  "basics-done": (solves: Solve[]) => BASICS.every((id) => solves.some((one) => one.caseId === id)),
  "no-peeking": (solves: Solve[]) => solves.filter(withoutPeeking).length >= 5,
  "good-neighbor": (_: Solve[], bestAnswers: number) => bestAnswers >= 3,
};

export type BadgeId = keyof typeof rules;
export const badgeIds = Object.keys(rules) as [BadgeId, ...BadgeId[]];

export function earnedBadges(solves: Solve[], bestAnswers = 0) {
  return badgeIds.filter((id) => rules[id](solves, bestAnswers));
}
