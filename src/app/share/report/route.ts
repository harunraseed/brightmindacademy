import { NextResponse, type NextRequest } from "next/server";
import { loadReportForShare } from "@/lib/reports/load";
import { renderReportPdf, reportFileName } from "@/lib/reports/pdf";
import { verifyShareToken } from "@/lib/reports/share-token";

/** Public, signed link for parents: /share/report?t=<token>. Works for 7 days, for one report only. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t") ?? "";
  let claims;
  try {
    claims = verifyShareToken(token);
  } catch {
    claims = null;
  }
  if (!claims) {
    return new NextResponse(
      "<!doctype html><meta name=viewport content='width=device-width'><title>Link expired</title><body style='font-family:system-ui;padding:40px;text-align:center;color:#334155'><h2 style='color:#0b2e6f'>This report link has expired</h2><p>Please ask BrightMind Academy to share the report again.</p></body>",
      { status: 410, headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } },
    );
  }
  const report = await loadReportForShare(claims.s, claims.t, claims.d);
  if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

  const pdf = await renderReportPdf(report);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${reportFileName(report)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}
