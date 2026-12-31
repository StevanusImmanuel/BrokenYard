/**
 * The code `./yard check` prints once a case is fixed. tools/yard works it out the same way in Bash.
 * The salt is public, so a determined person can forge one. That's fine: badges are a reward, not proof.
 */
export async function completionCode(sessionCode: string, caseId: string, salt: string) {
  const bytes = new TextEncoder().encode(`${sessionCode}:${caseId}:${salt}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = [...digest.slice(0, 4)].map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `K${caseId}-${hex.slice(0, 4)}-${hex.slice(4)}`;
}

/** Forgives lowercase, spaces and missing or fancy dashes. Null if it can't be a code at all. */
export function normalizeCode(typed: string) {
  const [, id, first, second] = /^K(\d{2})([\dA-F]{4})([\dA-F]{4})$/.exec(typed.toUpperCase().replace(/[^\dA-Z]/g, "")) ?? [];
  return id ? `K${id}-${first}-${second}` : null;
}
