import "server-only";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";

/**
 * Counts attempts in the database (works across server instances).
 * Returns true when the action is allowed. Fails open if the database is unreachable,
 * because Supabase Auth has its own limits behind this one.
 */
export async function allowAttempt(key: string, max: number, windowSeconds: number): Promise<boolean> {
  if (!isAdminClientConfigured()) return true;
  try {
    const { data, error } = await createAdminClient().rpc("check_rate_limit", {
      p_key: key.slice(0, 200),
      p_max: max,
      p_window_seconds: windowSeconds,
    });
    if (error) {
      console.error("[rate-limit]", error.message);
      return true;
    }
    return data === true;
  } catch (e) {
    console.error("[rate-limit]", e);
    return true;
  }
}
