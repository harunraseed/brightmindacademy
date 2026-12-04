import "server-only";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";

/** Records who did what (user management, shared reports). Never throws. */
export async function logAudit(
  actor: { id: string; email?: string | null },
  action: string,
  target?: string | null,
  details: Record<string, unknown> = {},
) {
  if (!isAdminClientConfigured()) return;
  try {
    await createAdminClient()
      .from("audit_log")
      .insert({ actor_id: actor.id, actor_email: actor.email ?? null, action, target: target ?? null, details });
  } catch (e) {
    console.error("[audit]", e);
  }
}
