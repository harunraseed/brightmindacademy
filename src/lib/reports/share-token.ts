import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { PeriodType } from "@/lib/types";

/**
 * Signed, expiring links so parents can open a report PDF from WhatsApp without an account.
 * The link only ever opens that one student's report for that one period.
 */
export interface ShareClaims {
  s: string; // student id
  t: PeriodType;
  d: string; // period start yyyy-MM-dd
  e: number; // expires (unix seconds)
}

const SHARE_DAYS = 7;

function secret(): string {
  const s = process.env.REPORT_SHARE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error("SHARE_SECRET_NOT_CONFIGURED");
  // Derive a dedicated key so the raw secret is never used directly.
  return createHmac("sha256", s).update("brightmind-report-share-v1").digest("hex");
}

const b64 = (buf: Buffer) => buf.toString("base64url");

export function isShareConfigured(): boolean {
  return Boolean(process.env.REPORT_SHARE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function createShareToken(studentId: string, type: PeriodType, start: string, days = SHARE_DAYS): string {
  const claims: ShareClaims = { s: studentId, t: type, d: start, e: Math.floor(Date.now() / 1000) + days * 86400 };
  const body = b64(Buffer.from(JSON.stringify(claims)));
  const sig = b64(createHmac("sha256", secret()).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyShareToken(token: string): ShareClaims | null {
  if (!token || token.length > 600) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ShareClaims;
    if (typeof claims.e !== "number" || claims.e < Date.now() / 1000) return null;
    if (!/^[0-9a-f-]{36}$/i.test(claims.s) || !["week", "month"].includes(claims.t) || !/^\d{4}-\d{2}-\d{2}$/.test(claims.d)) return null;
    return claims;
  } catch {
    return null;
  }
}
