import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { WorksheetsBrowser } from "@/components/worksheets/worksheets-browser";
import { getMe, getMyWorksheets } from "@/lib/data/portal";

export const metadata: Metadata = { title: "Worksheets" };

export default async function StudentWorksheetsPage() {
  const [{ me }, items] = await Promise.all([getMe(), getMyWorksheets()]);
  return (
    <div className="space-y-5">
      <PageHeader title="Worksheets" description={`Practice material for Grade ${me.grade} ${me.board}. Download and practise any time.`} />
      <WorksheetsBrowser items={items} canManage={false} />
    </div>
  );
}
