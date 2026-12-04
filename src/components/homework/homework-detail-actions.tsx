"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RosterStudent } from "@/lib/data/academics";
import type { Homework } from "@/lib/types";
import { HomeworkFormDialog } from "./homework-form-dialog";

export function HomeworkDetailActions({ homework, roster }: { homework: Homework; roster: RosterStudent[] }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setKey((k) => k + 1);
          setOpen(true);
        }}
      >
        <Pencil /> Edit
      </Button>
      <HomeworkFormDialog key={key} open={open} onOpenChange={setOpen} roster={roster} editing={homework} />
    </>
  );
}
