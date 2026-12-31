export interface Solve {
  caseId: string;
  hintsOpened: number;
  gaveUp: boolean;
}

/** In the order they hang on the wall. */
const rules = {
  "first-bolt": (solves: Solve[]) => solves.length >= 1,
};

export type BadgeId = keyof typeof rules;
export const badgeIds = Object.keys(rules) as [BadgeId, ...BadgeId[]];

export function earnedBadges(solves: Solve[]) {
  return badgeIds.filter((id) => rules[id](solves));
}
