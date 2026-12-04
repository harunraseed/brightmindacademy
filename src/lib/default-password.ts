import "server-only";
import { randomInt } from "node:crypto";

/**
 * Starting password shown in the "create login" forms.
 * Set DEFAULT_STUDENT_PASSWORD to use one shared default (users must still change it at first sign-in);
 * otherwise a random, readable one is suggested each time.
 */
export function suggestedPassword(): string {
  const fixed = process.env.DEFAULT_STUDENT_PASSWORD?.trim();
  if (fixed && fixed.length >= 8 && /[A-Za-z]/.test(fixed) && /\d/.test(fixed)) return fixed;
  const set = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (;;) {
    const s = Array.from({ length: 8 }, () => set[randomInt(set.length)]).join("");
    if (/\d/.test(s) && /[A-Za-z]/.test(s)) return `BM-${s.slice(0, 4)}-${s.slice(4)}`;
  }
}
