import type { PostgrestError } from "@supabase/supabase-js";

/** Turns a Supabase/Postgres error into a sentence the instructor can act on. */
export function friendlyError(error: PostgrestError | Error | null | undefined, fallback = "Something went wrong."): string {
  if (!error) return fallback;
  const code = "code" in error ? error.code : undefined;
  switch (code) {
    case "23505":
      return "This already exists.";
    case "23503":
      return "This record is linked to something that no longer exists.";
    case "23514":
      return "Some values are not allowed. Please check the form.";
    case "42501":
    case "PGRST301":
      return "Your session has expired. Please sign in again.";
    case "P0002":
      return "This record no longer exists. Refresh the page.";
    case "PGRST202":
    case "42883":
      return "Database functions are missing. Run supabase/migrations/0001_init.sql in the Supabase SQL editor.";
    case "42P01":
      return "Database tables are missing. Run supabase/migrations/0001_init.sql in the Supabase SQL editor.";
  }
  if (process.env.NODE_ENV !== "production") console.error("[supabase]", error);
  return fallback;
}
