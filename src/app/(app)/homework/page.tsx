import type { Metadata } from "next";
import { HomeworkList } from "@/components/homework/homework-list";
import { PageHeader } from "@/components/shared/page-header";
import { getHomeworkList } from "@/lib/data/academics";

export const metadata: Metadata = { title: "Homework" };

export default async function HomeworkPage() {
  const { items, roster } = await getHomeworkList();
  return (
    <div className="space-y-5">
      <PageHeader title="Homework" description="Post homework for a class or chosen students. Review photo submissions, approve, send back for redo, and add comments." />
      <HomeworkList items={items} roster={roster} />
    </div>
  );
}
