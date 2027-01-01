import { z } from "zod";

// Characters nobody can see, and ones that turn the text around them the other way. With those, a name can look
// empty, or like someone else's. Joiners stay: emoji and several languages need them.
const unseen = /[\u00AD\u115F\u1160\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\u2800\u3164\uFEFF\uFFA0]|\u034F|[\u{E0000}-\u{E007F}]/gu;
// eslint-disable-next-line no-control-regex -- finding these is the point
const control = /[\0-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g;

export const tidy = (text: string) => text.replace(unseen, "").replace(control, "").trim();
/** The same, on one line. */
export const tidyLine = (text: string) => tidy(text.replace(/\s+/g, " "));

/** What people write, cleaned up before its length counts. */
export const words = (min: number, max: number) => z.string().transform(tidy).pipe(z.string().min(min).max(max));
export const line = (min: number, max: number) => z.string().transform(tidyLine).pipe(z.string().min(min).max(max));
