import { Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MeetButton({
  href,
  label = "Join GMeet",
  size = "default",
  className,
}: {
  href: string | null | undefined;
  label?: string;
  size?: "default" | "sm" | "lg";
  className?: string;
}) {
  if (!href) {
    return (
      <Button size={size} variant="outline" disabled className={className} title="No Google Meet link saved">
        <Video />
        No link
      </Button>
    );
  }
  return (
    <Button asChild size={size} variant="meet" className={cn(className)}>
      <a href={href} target="_blank" rel="noopener noreferrer">
        <Video />
        {label}
      </a>
    </Button>
  );
}
