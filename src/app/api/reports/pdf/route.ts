import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { loadReportForViewer } from "@/lib/reports/load";
import { renderReportPdf, reportFileName } from "@/lib/reports/pdf";

const query = z.object({
  student: z.string().uuid(),
  type: z.enum(["week", "month"]),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  download: z.enum(["0", "1"]).optional(),
});

/** GET /api/reports/pdf?student=<id>&type=week|month&start=yyyy-MM-dd[&download=1] */
export async function GET(request: NextRequest) {
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const { student, type, start, download } = parsed.data;

  const access = await loadReportForViewer(student, type, start);
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

  const pdf = await renderReportPdf(access.report);
  const name = reportFileName(access.report);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download === "1" ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
