"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SUBJECT_SUGGESTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function SubjectsInput({
  value,
  onChange,
  invalid,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  invalid?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const has = (s: string) => value.some((v) => v.toLowerCase() === s.toLowerCase());

  function add(raw: string) {
    const s = raw.trim().replace(/\s+/g, " ");
    if (!s || has(s) || s.length > 60) return;
    onChange([...value, s]);
    setDraft("");
  }
  function toggle(s: string) {
    onChange(has(s) ? value.filter((v) => v.toLowerCase() !== s.toLowerCase()) : [...value, s]);
  }

  const custom = value.filter((v) => !SUBJECT_SUGGESTIONS.some((s) => s.toLowerCase() === v.toLowerCase()));

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-1.5">
        {[...SUBJECT_SUGGESTIONS, ...custom].map((s) => {
          const active = has(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggle(s)}
              aria-pressed={active}
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition",
                active ? "border-indigo-600 bg-indigo-600 text-white" : "bg-card text-slate-600 hover:bg-slate-50",
                invalid && !active && "border-rose-200",
              )}
            >
              {s}
              {active && <X className="size-3" />}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(draft);
            }
          }}
          placeholder="Other subject…"
          className="max-w-xs"
          aria-label="Add another subject"
        />
        <Button type="button" variant="outline" size="icon" onClick={() => add(draft)} aria-label="Add subject">
          <Plus />
        </Button>
      </div>
    </div>
  );
}
