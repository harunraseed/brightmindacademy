import type { Metadata } from "next";
import { ClassCalendar } from "@/components/calendar/class-calendar";
import { PageHeader } from "@/components/shared/page-header";
import { getActiveStudentsLite } from "@/lib/data/queries";
import { isEmailConfigured } from "@/lib/email/mailer";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const students = await getActiveStudentsLite();
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="hidden sm:block">
        <PageHeader
          title="Class calendar"
          description="Tap a class for details. Drag to reschedule, or select an empty slot to add an extra or compensation class."
        />
      </div>
      <ClassCalendar students={students} emailEnabled={isEmailConfigured()} />
    </div>
  );
}
