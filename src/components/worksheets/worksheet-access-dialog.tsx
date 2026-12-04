"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { StudentPicker, type PickerStudent } from "@/components/shared/student-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { updateWorksheetAccess } from "@/lib/actions/worksheets";
import type { Worksheet } from "@/lib/types";

/** Choose which students of the worksheet's grade + board can see it. */
export function WorksheetAccessDialog({ worksheet, roster, onClose }: { worksheet: Worksheet; roster: PickerStudent[]; onClose: () => void }) {
  const classStudents = roster.filter((s) => s.grade === worksheet.grade && (worksheet.board === null || s.board === worksheet.board));
  const [visible, setVisible] = useState(() => classStudents.filter((s) => !(worksheet.excluded_student_ids ?? []).includes(s.id)).map((s) => s.id));
  const [pending, start] = useTransition();

  function save() {
    start(async () => {
      const hidden = classStudents.filter((s) => !visible.includes(s.id)).map((s) => s.id);
      const res = await updateWorksheetAccess(worksheet.id, hidden);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? "Saved");
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Who can see “{worksheet.title}”?</DialogTitle>
          <DialogDescription>
            Shared with {worksheet.grade} {worksheet.board ?? "(all boards)"}. Untick students who should not see it. New students joining this class will see it.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <StudentPicker students={classStudents} selected={visible} onChange={setVisible} label="Can see" />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
