"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";

export function PasswordInput({
  id,
  name,
  autoComplete = "current-password",
  invalid,
  placeholder = "••••••••",
}: {
  id: string;
  name: string;
  autoComplete?: string;
  invalid?: boolean;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <Input
        id={id}
        name={name}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        required
        placeholder={placeholder}
        className="h-11 pr-11 pl-9 sm:h-11"
        aria-invalid={invalid || undefined}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:text-slate-700"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

/** Shows which password rules are met as the user types. */
export function PasswordRules() {
  return (
    <ul className="grid gap-1 text-xs text-muted-foreground">
      <li>• At least 8 characters</li>
      <li>• At least one letter and one number</li>
    </ul>
  );
}
