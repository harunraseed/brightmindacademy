"use client";

import { Check, Copy, KeyRound, MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Credential } from "@/lib/actions/users";
import { buildWhatsAppUrl } from "@/lib/format";

function loginMessage(c: Credential, origin: string) {
  return [
    `Hello ${c.name.split(" ")[0]}! Your BrightMind Academy login is ready 🎓`,
    ``,
    `Website: ${origin}/login`,
    `Email: ${c.email}`,
    `Temporary password: ${c.password}`,
    ``,
    `You will be asked to set your own password the first time you sign in.`,
  ].join("\n");
}

/** Shows new login details ONCE, with copy and WhatsApp buttons. */
export function CredentialsDialog({ items, onClose, title = "Login details" }: { items: Credential[]; onClose: () => void; title?: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  async function copy(c: Credential) {
    await navigator.clipboard.writeText(loginMessage(c, origin)).catch(() => undefined);
    setCopied(c.email);
    toast.success("Copied");
  }

  return (
    <Dialog open={items.length > 0} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-5 text-brand" /> {title}
          </DialogTitle>
          <DialogDescription>
            Share these now. For safety the password is not shown again. Everyone must choose their own password at first sign-in.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {items.map((c) => {
            const wa = buildWhatsAppUrl(c.phone, loginMessage(c, origin));
            return (
              <div key={c.email} className="rounded-xl border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1 text-sm">
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <p className="truncate text-slate-600">{c.email}</p>
                    <p className="font-mono text-base tracking-wide text-slate-900 select-all">{c.password}</p>
                    {c.emailed && <p className="text-xs font-medium text-emerald-700">Emailed to {c.email}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col gap-2">
                    <Button size="sm" variant="outline" onClick={() => copy(c)}>
                      {copied === c.email ? <Check /> : <Copy />} Copy
                    </Button>
                    {wa && (
                      <Button size="sm" variant="whatsapp" asChild>
                        <a href={wa} target="_blank" rel="noopener noreferrer">
                          <MessageCircle /> WhatsApp
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
