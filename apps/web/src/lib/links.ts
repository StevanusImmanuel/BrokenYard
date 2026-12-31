export const links = {
  home: "/",
  about: "/about",
  signIn: "/sign-in",
  signInEnded: "/sign-in/ended",
  dashboard: "/app",
  cases: "/app/cases",
  case: (slug: string) => `/app/cases/${slug}`,
  download: (id: string, slug: string) => `/app/downloads/${id}-${slug}.zip`,
  setup: "/setup",
  /** Setup, with a way back to the case you came from. */
  setupFrom: (slug: string) => `/setup?from=${slug}`,
  source: "https://github.com/StevanusImmanuel/BrokenYard",
  issues: "https://github.com/StevanusImmanuel/BrokenYard/issues",
};
