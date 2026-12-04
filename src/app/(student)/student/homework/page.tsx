import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { StudentHomeworkList } from "@/components/student/homework-card-list";
import { getMyHomework } from "@/lib/data/portal";

export const metadata: Metadata = { title: "Homework" };

export default async function StudentHomeworkPage() {
  const items = await getMyHomework();
  return (
    <div className="space-y-5">
      <PageHeader title="Homework" description="Open a homework, take photos of your work and hand it in. Your teacher's feedback appears here." />
      <StudentHomeworkList items={items} />
    </div>
  );
}
