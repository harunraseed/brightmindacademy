import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { TestsList } from "@/components/tests/tests-list";
import { getRoster, getTests } from "@/lib/data/academics";

export const metadata: Metadata = { title: "Tests" };

export default async function TestsPage() {
  const [tests, roster] = await Promise.all([getTests(), getRoster()]);
  return (
    <div className="space-y-5">
      <PageHeader title="Tests" description="Create a test for chosen students, enter their marks, and results flow into each student's charts and reports." />
      <TestsList tests={tests} roster={roster} />
    </div>
  );
}
