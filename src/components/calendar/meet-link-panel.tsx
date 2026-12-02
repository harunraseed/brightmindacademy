"use client";

import { useState, useTransition } from "react";
import { Copy, ExternalLink, Loader2, Pencil, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MeetButton } from "@/components/shared/meet-button";
import { updateSessionMeetLink } from "@/lib/actions/sessions";

/**
 * Meet link for one class: launch it, create a fresh Meet, or paste a different link.
 * Google Meet has no "create link" API without connecting your Google account, so
 * "Create new Meet" opens meet.google.com/new in a new tab; copy its link and paste it here.
 */
export function MeetLinkPanel({
  sessionId,
  link,
  studentName,
  onSaved,
}: {
  sessionId: string;
  link: string | null;
  studentName: string;
  onSaved: (link: string) => void;
}) {
  const [editing, setEditing] = useState(!link);
  const [value, setValue] = useState(link ?? "");
  const [applyToAll, setApplyToAll] = useState(false);
  const [openedNew, setOpenedNew] = useState(false);
  const [saving, startSave] = useTransition();

  function createNew() {
    window.open("https://meet.google.com/new", "_blank", "noopener,noreferrer");
    setOpenedNew(true);
    setEditing(true);
    setValue("");
  }

  function save() {
    startSave(async () => {
      const res = await updateSessionMeetLink(sessionId, value, applyToAll);
      if (res.ok) {
        toast.success(applyToAll ? `Link saved for all upcoming classes of ${studentName}` : "Link saved for this class");
        onSaved(res.data!.link);
        setEditing(false);
        setOpenedNew(false);
      } else toast.error(res.error);
    });
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy. Select the link and copy it manually.");
    }
  }

  return (
    <div className="space-y-3">
      {link && !editing && (
        <>
          <MeetButton href={link} label="Launch GMeet" size="lg" className="w-full" />
          <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200">
            <span className="min-w-0 flex-1 truncate" title={link}>
              {link}
            </span>
            <button type="button" onClick={copy} className="text-slate-400 hover:text-slate-700" aria-label="Copy link">
              <Copy className="size-4" />
            </button>
          </div>
        </>
      )}

      {editing ? (
        <div className="space-y-2 rounded-lg bg-white p-3 ring-1 ring-slate-200">
          {openedNew ? (
            <p className="text-xs text-slate-600">
              A new Meet opened in another tab. Copy its link (it looks like <b>meet.google.com/abc-defg-hij</b>) and paste
              it below.
            </p>
          ) : (
            !link && <p className="text-xs text-slate-600">No Meet link for this class yet. Create one or paste a link.</p>
          )}
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            inputMode="url"
            aria-label="Meet link for this class"
          />
          <label className="flex items-start gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-indigo-600"
              checked={applyToAll}
              onChange={(e) => setApplyToAll(e.target.checked)}
            />
            Also use this link for all upcoming classes of {studentName}
          </label>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={save} disabled={saving || !value.trim()}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              Save link
            </Button>
            {!openedNew && (
              <Button size="sm" variant="outline" onClick={createNew}>
                <Plus /> Create new Meet
              </Button>
            )}
            {link && (
              <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setOpenedNew(false); setValue(link); }}>
                Cancel
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" variant="outline" onClick={createNew}>
            <ExternalLink /> Create new Meet
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil /> Change link
          </Button>
        </div>
      )}
    </div>
  );
}
