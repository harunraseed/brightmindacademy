"use client";

import { useEffect } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function StudentError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <EmptyState
      illustration="search"
      title="Something went wrong"
      description="We could not load this page. Check your internet connection and try again."
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
