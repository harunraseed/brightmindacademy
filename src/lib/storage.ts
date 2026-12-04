import "server-only";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import type { SignedFile } from "@/lib/types";

export type Bucket = "materials" | "submissions";

/**
 * Creates short-lived download links. ONLY call this with paths taken from rows the
 * current user was allowed to read (queries run with the user's own session, so
 * Row-Level Security has already decided what they may see).
 */
export async function signPaths(
  bucket: Bucket,
  files: { path: string; name?: string }[],
  opts: { expiresIn?: number; download?: boolean } = {},
): Promise<SignedFile[]> {
  if (!files.length) return [];
  const fallback = files.map((f) => ({ path: f.path, url: null, name: f.name ?? f.path.split("/").pop() ?? "file" }));
  if (!isAdminClientConfigured()) return fallback;
  const storage = createAdminClient().storage.from(bucket);
  const expiresIn = opts.expiresIn ?? 60 * 60;

  if (opts.download) {
    return Promise.all(
      files.map(async (f) => {
        const name = f.name ?? f.path.split("/").pop() ?? "file";
        const { data } = await storage.createSignedUrl(f.path, expiresIn, { download: name });
        return { path: f.path, url: data?.signedUrl ?? null, name };
      }),
    );
  }
  const { data, error } = await storage.createSignedUrls(
    files.map((f) => f.path),
    expiresIn,
  );
  if (error || !data) return fallback;
  const byPath = new Map(data.map((d) => [d.path, d.signedUrl]));
  return files.map((f) => ({ path: f.path, url: byPath.get(f.path) ?? null, name: f.name ?? f.path.split("/").pop() ?? "file" }));
}

/** Deletes files with the service role (after the caller was checked). Never throws. */
export async function removePaths(bucket: Bucket, paths: string[]) {
  if (!paths.length || !isAdminClientConfigured()) return;
  try {
    await createAdminClient().storage.from(bucket).remove(paths);
  } catch (e) {
    console.error("[storage] remove failed:", e);
  }
}
