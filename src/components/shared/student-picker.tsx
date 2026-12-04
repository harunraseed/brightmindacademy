"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Board, Grade } from "@/lib/types";

export type PickerStudent = { id: string; full_name: string; grade: Grade; board: Board };

/** Tick boxes for choosing students, with Select all / Clear and a search box for long lists. */
export function StudentPicker({
  students,
  selected,
  onChange,
  emptyText = "No active students in this grade and board.",
  label,
}: {
  students: PickerStudent[];
  selected: string[];
  onChange: (ids: string[]) => void;
  emptyText?: string;
  label?: string;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? students.filter((s) => s.full_name.toLowerCase().includes(q)) : students;
  const chosen = students.filter((s) => selected.includes(s.id)).length;
  const allShownChosen = shown.length > 0 && shown.every((s) => selected.includes(s.id));

  function toggleAll() {
    const ids = shown.map((s) => s.id);
    onChange(allShownChosen ? selected.filter((id) => !ids.includes(id)) : Array.from(new Set([...selected, ...ids])));
  }

  return (
    <div className="rounded-lg border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <span className="text-sm text-slate-700">
          {label ?? "Students"}: <span className="font-semibold tabular-nums">{chosen}</span> of {students.length}
        </span>
        <div className="flex items-center gap-2">
          {students.length > 8 && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-slate-400" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find…" className="h-8 w-32 pl-7 text-sm sm:h-8" aria-label="Find a student" />
            </div>
          )}
          <button type="button" onClick={toggleAll} disabled={!shown.length} className="text-sm font-medium text-primary hover:underline disabled:opacity-40">
            {allShownChosen ? "Clear" : "Select all"}
          </button>
        </div>
      </div>
      <div className="max-h-48 overflow-y-auto p-1.5">
        {shown.length === 0 && <p className="p-2 text-sm text-muted-foreground">{students.length ? "No match." : emptyText}</p>}
        {shown.map((s) => (
          <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={selected.includes(s.id)}
              onChange={(e) => onChange(e.target.checked ? [...selected, s.id] : selected.filter((x) => x !== s.id))}
            />
            <span className="text-slate-800">{s.full_name}</span>
            <span className="text-xs text-muted-foreground">{s.board}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
