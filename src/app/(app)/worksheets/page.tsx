import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { WorksheetsBrowser } from "@/components/worksheets/worksheets-browser";
import { getRoster, getWorksheets } from "@/lib/data/academics";

export const metadata: Metadata = { title: "Worksheets" };

export default async function WorksheetsPage() {
  const [items, roster] = await Promise.all([getWorksheets(), getRoster()]);
  return (
    <div className="space-y-5">
      <PageHeader title="Worksheets" description="Share practice material by grade and board. Students of the same class and board can download it, and you can hide any worksheet from chosen students." />
      <WorksheetsBrowser items={items} canManage roster={roster} />
    </div>
  );
}
