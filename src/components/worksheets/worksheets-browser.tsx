"use client";

import { useMemo, useState, useTransition } from "react";
import { Download, EyeOff, FileImage, FileSpreadsheet, FileText, Presentation, Trash2, Upload, UserCog } from "lucide-react";
import { toast } from "sonner";
import { GradeBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deleteWorksheet } from "@/lib/actions/worksheets";
import type { PickerStudent } from "@/components/shared/student-picker";
import { WorksheetAccessDialog } from "./worksheet-access-dialog";
import { APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import { formatBytes } from "@/lib/format";
import type { Worksheet } from "@/lib/types";
import { WorksheetUploadDialog } from "./worksheet-upload-dialog";

function FileIcon({ mime }: { mime: string | null }) {
  const cls = "size-5";
  if (mime?.startsWith("image/")) return <FileImage className={`${cls} text-violet-600`} />;
  if (mime?.includes("sheet") || mime?.includes("excel")) return <FileSpreadsheet className={`${cls} text-emerald-600`} />;
  if (mime?.includes("presentation") || mime?.includes("powerpoint")) return <Presentation className={`${cls} text-orange-600`} />;
  return <FileText className={`${cls} text-rose-600`} />;
}

export function WorksheetsBrowser({
  items,
  canManage,
  roster = [],
}: {
  items: (Worksheet & { url: string | null })[];
  canManage: boolean;
  roster?: PickerStudent[];
}) {
  const [access, setAccess] = useState<Worksheet | null>(null);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("all");
  const [grade, setGrade] = useState("all");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadKey, setUploadKey] = useState(0);
  const [pending, start] = useTransition();

  const subjects = useMemo(() => [...new Set(items.map((w) => w.subject))].sort(), [items]);
  const grades = useMemo(() => [...new Set(items.map((w) => w.grade))], [items]);
  const shown = items.filter((w) => {
    if (subject !== "all" && w.subject !== subject) return false;
    if (grade !== "all" && w.grade !== grade) return false;
    const q = query.trim().toLowerCase();
    return !q || [w.title, w.subject, w.description ?? "", w.file_name].some((v) => v.toLowerCase().includes(q));
  });

  const [toDelete, setToDelete] = useState<Worksheet | null>(null);

  function remove(w: Worksheet) {
    start(async () => {
      const res = await deleteWorksheet(w.id);
      if (res.ok) toast.success("Worksheet deleted");
      else toast.error(res.error);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row">
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search worksheets…" className="sm:w-64" aria-label="Search worksheets" />
          <Select value={subject} onValueChange={setSubject}>
            <SelectTrigger className="sm:w-44" aria-label="Subject">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All subjects</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {canManage && grades.length > 1 && (
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger className="sm:w-36" aria-label="Grade">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All grades</SelectItem>
                {grades.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        {canManage && (
          <Button
            variant="brand"
            onClick={() => {
              setUploadKey((k) => k + 1);
              setUploadOpen(true);
            }}
          >
            <Upload /> Upload worksheet
          </Button>
        )}
      </div>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            illustration={items.length ? "search" : "fees"}
            title={items.length ? "No matching worksheets" : "No worksheets yet"}
            description={canManage ? "Upload PDFs or images for a grade and board. Students of that class see them right away." : "Your teacher has not shared any worksheets for your class yet."}
          />
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((w) => (
            <li key={w.id}>
              <Card className="flex h-full flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-50">
                    <FileIcon mime={w.mime_type} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-medium text-slate-900">{w.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {canManage && <GradeBadge grade={w.grade} />}
                      {canManage && <span>{w.board ?? "All boards"} ·</span>}
                      <span>{w.subject}</span>
                      {canManage && (w.excluded_student_ids?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <EyeOff className="size-3.5" /> Hidden from {w.excluded_student_ids!.length}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {w.description && <p className="line-clamp-3 text-sm text-slate-600">{w.description}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
                  <span className="text-xs text-muted-foreground">
                    {formatDateInTz(w.created_at, "d MMM yyyy", APP_TIMEZONE)} · {formatBytes(w.size_bytes)}
                  </span>
                  <div className="flex gap-1.5">
                    {canManage && (
                      <Button size="icon-sm" variant="ghost" onClick={() => setAccess(w)} aria-label={`Who can see ${w.title}`} title="Who can see it">
                        <UserCog />
                      </Button>
                    )}
                    {canManage && (
                      <Button size="icon-sm" variant="ghost" onClick={() => setToDelete(w)} disabled={pending} aria-label={`Delete ${w.title}`}>
                        <Trash2 className="text-rose-600" />
                      </Button>
                    )}
                    {w.url ? (
                      <Button size="sm" asChild>
                        <a href={w.url}>
                          <Download /> Download
                        </a>
                      </Button>
                    ) : (
                      <Button size="sm" disabled title="Downloads need SUPABASE_SERVICE_ROLE_KEY">
                        <Download /> Download
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {canManage && <WorksheetUploadDialog key={uploadKey} open={uploadOpen} onOpenChange={setUploadOpen} roster={roster} />}
      {canManage && access && <WorksheetAccessDialog key={access.id} worksheet={access} roster={roster} onClose={() => setAccess(null)} />}
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete "${toDelete?.title ?? ""}"?`}
        description="Students will no longer see or download it. This cannot be undone."
        onConfirm={() => toDelete && remove(toDelete)}
      />
    </div>
  );
}
