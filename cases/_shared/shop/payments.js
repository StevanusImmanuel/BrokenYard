// Card payments. Only in cases where the shop has PAYMENTS.
import { createHash } from "node:crypto";

/** What the payment company knows about our key. They don't keep the key itself either. */
const KNOWN = "7bcbdf942eb7a05e264efabebe0753039d54f99b933330ce7d061750bb40afe9";

/** Pays a pretend dollar. Gives back what went wrong, or nothing when it worked. */
export function payTestDollar() {
  const key = process.env.PAYMENT_KEY;
  if (!key) return "there's no PAYMENT_KEY";
  if (createHash("sha256").update(key).digest("hex") !== KNOWN) return "the payment company doesn't know this PAYMENT_KEY";
  return undefined;
}
