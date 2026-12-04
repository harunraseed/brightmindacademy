"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { BookOpenCheck, CalendarClock, MoreHorizontal, Paperclip, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { GradeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { deleteHomework } from "@/lib/actions/homework";
import { APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import type { HomeworkRow, RosterStudent } from "@/lib/data/academics";
import { HomeworkFormDialog } from "./homework-form-dialog";

type Filter = "review" | "open" | "past" | "all";

export function HomeworkList({ items, roster }: { items: HomeworkRow[]; roster: RosterStudent[] }) {
  const [now] = useState(() => Date.now());
  const toReview = items.filter((h) => h.counts.submitted > 0).length;
  const [filter, setFilter] = useState<Filter>(toReview ? "review" : "open");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<HomeworkRow | null>(null);
  const [deleting, setDeleting] = useState<HomeworkRow | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((h) => {
        const due = new Date(h.due_at).getTime();
        if (filter === "review" && h.counts.submitted === 0) return false;
        if (filter === "open" && due < now) return false;
        if (filter === "past" && due >= now) return false;
        if (!q) return true;
        return [h.title, h.subject, h.grade, h.board ?? ""].some((v) => v.toLowerCase().includes(q));
      })
      .sort((a, b) => (filter === "open" ? a.due_at.localeCompare(b.due_at) : b.due_at.localeCompare(a.due_at)));
  }, [items, filter, query, now]);

  function openNew() {
    setEditing(null);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }
  function openEdit(h: HomeworkRow) {
    setEditing(h);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="review">
              To review {toReview > 0 && <Badge className="bg-brand/20 text-primary ring-brand/30">{toReview}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="open">Open</TabsTrigger>
            <TabsTrigger value="past">Past</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex gap-2">
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title, subject, grade…" className="lg:w-72" aria-label="Search homework" />
          <Button onClick={openNew} variant="brand">
            <Plus /> Post homework
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            illustration={items.length ? "relax" : "calendar"}
            title={items.length ? (filter === "review" ? "Nothing waiting for review" : "No homework here") : "No homework yet"}
            description={items.length ? "Try another tab." : "Post homework for a class. Students upload photos of their work and you review them here."}
            action={
              !items.length && (
                <Button onClick={openNew} variant="brand">
                  <Plus /> Post homework
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((h) => {
            const handed = h.counts.submitted + h.counts.approved + h.counts.needs_revision + h.counts.rejected;
            const pct = h.target ? Math.round((handed / h.target) * 100) : 0;
            const overdue = new Date(h.due_at).getTime() < now;
            return (
              <li key={h.id}>
                <Card className="flex h-full flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/homework/${h.id}`} className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-medium text-slate-900 hover:text-blue-700">{h.title}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <GradeBadge grade={h.grade} />
                        <span>{h.board ?? "All boards"}</span>
                        <span>·</span>
                        <span>{h.subject}</span>
                        {h.attachment_path && <Paperclip className="size-3.5" aria-label="Has attachment" />}
                      </div>
                    </Link>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${h.title}`}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/homework/${h.id}`}>
                            <BookOpenCheck /> Review submissions
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => openEdit(h)}>
                          <Pencil /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(h)}>
                          <Trash2 /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <p className={`flex items-center gap-1.5 text-sm ${overdue ? "text-slate-500" : "text-slate-700"}`}>
                    <CalendarClock className="size-4 text-slate-400" />
                    Due {formatDateInTz(h.due_at, "EEE d MMM, h:mm a", APP_TIMEZONE)}
                  </p>
                  <div className="mt-auto space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" /> {handed}/{h.target} handed in
                      </span>
                      <span className="flex gap-2">
                        {h.counts.submitted > 0 && <span className="font-semibold text-sky-700">{h.counts.submitted} to review</span>}
                        {h.counts.approved > 0 && <span className="text-emerald-700">{h.counts.approved} approved</span>}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-blue-700" style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <HomeworkFormDialog key={formKey} open={formOpen} onOpenChange={setFormOpen} roster={roster} editing={editing} />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>All submissions and photos for this homework are deleted too. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                const target = deleting;
                if (!target) return;
                startDelete(async () => {
                  const res = await deleteHomework(target.id);
                  if (res.ok) toast.success("Homework deleted");
                  else toast.error(res.error);
                  setDeleting(null);
                });
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
