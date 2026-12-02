import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { StudentsView } from "@/components/students/students-view";
import { getStudentsPageData } from "@/lib/data/queries";
import { isEmailConfigured } from "@/lib/email/mailer";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage() {
  const students = await getStudentsPageData();
  const active = students.filter((s) => s.status === "active").length;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Students"
        description={`${active} active of ${students.length} total. Classes = conducted / planned this month.`}
      />
      <StudentsView students={students} emailEnabled={isEmailConfigured()} />
    </div>
  );
}
