/** Where to go after signing in: the page someone was on, but only ever one of ours under /app. */
export const nextPage = (query: string) => {
  const next = new URLSearchParams(query).get("next") ?? "";
  return /^\/app(\/[\w/-]*)?(\?[^\\]*)?$/.test(next) ? next : "/app";
};

export const links = {
  home: "/",
  about: "/about",
  signIn: "/sign-in",
  signInEnded: "/sign-in/ended",
  signInEndedOn: (page: string) => `/sign-in/ended?next=${encodeURIComponent(page)}`,
  dashboard: "/app",
  cases: "/app/cases",
  case: (slug: string) => `/app/cases/${slug}`,
  download: (id: string, slug: string) => `/app/downloads/${id}-${slug}.zip`,
  community: "/app/community",
  communityFor: (id: string) => `/app/community?case=${id}`,
  ask: "/app/community/ask",
  question: (id: string) => `/app/community/question?id=${encodeURIComponent(id)}`,
  moderation: "/app/moderation",
  forbidden: "/errors/403",
  wall: "/app/wall",
  settings: "/app/settings",
  setup: "/setup",
  /** Setup, with a way back to the case you came from. */
  setupFrom: (slug: string) => `/setup?from=${slug}`,
  source: "https://github.com/StevanusImmanuel/BrokenYard",
  issues: "https://github.com/StevanusImmanuel/BrokenYard/issues",
};
