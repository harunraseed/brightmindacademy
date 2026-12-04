import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MarksSheet } from "@/components/tests/marks-sheet";
import { GradeBadge } from "@/components/shared/badges";
import { getTestDetail } from "@/lib/data/academics";
import { formatDateInTz } from "@/lib/dates";

export const metadata: Metadata = { title: "Test" };

export default async function TestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await getTestDetail(id);
  if (!data) notFound();
  const { test, students, results, roster } = data;
  return (
    <div className="space-y-5">
      <Link href="/tests" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-slate-900">
        <ArrowLeft className="size-4" /> Tests
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{test.title}</h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <GradeBadge grade={test.grade} />
          <span>
            {test.board ?? "All boards"} · {test.subject} · {formatDateInTz(`${test.test_date}T12:00:00Z`, "EEEE, d MMM yyyy", "UTC")}
          </span>
        </div>
        {test.description && <p className="mt-2 text-sm text-slate-600">{test.description}</p>}
      </div>
      <MarksSheet key={test.id} test={test} students={students} results={Object.fromEntries(results)} roster={roster} />
    </div>
  );
}
