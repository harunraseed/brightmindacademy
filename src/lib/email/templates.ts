import { APP_NAME } from "@/lib/constants";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Branded, table-based email layout that renders in Gmail, Outlook and phones. */
export function brandedEmail(opts: {
  preheader: string;
  title: string;
  paragraphs: string[];
  button?: { label: string; url: string };
  footnote?: string;
  details?: { label: string; value: string }[];
}): string {
  const rows = (opts.details ?? [])
    .map(
      (d) =>
        `<tr><td style="padding:6px 0;color:#64748b;font-size:13px;width:140px">${esc(d.label)}</td><td style="padding:6px 0;color:#0f172a;font-size:14px;font-weight:600;font-family:ui-monospace,Menlo,Consolas,monospace">${esc(d.value)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f1f5f9">
<span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<tr><td style="background:#0b2e6f;padding:20px 24px">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td><img src="cid:bm-logo" width="48" height="48" alt="" style="display:block;border-radius:50%;background:#ffffff"></td>
    <td style="padding-left:12px;color:#ffffff;font-size:17px;font-weight:700">${esc(APP_NAME)}</td>
  </tr></table>
</td></tr>
<tr><td style="padding:28px 24px 8px">
  <h1 style="margin:0 0 14px;font-size:20px;color:#0f172a">${esc(opts.title)}</h1>
  ${opts.paragraphs.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:#334155">${esc(p)}</p>`).join("")}
  ${rows ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 12px;background:#f8fafc;border-radius:10px;padding:8px 14px;width:100%">${rows}</table>` : ""}
  ${
    opts.button
      ? `<p style="margin:20px 0"><a href="${esc(opts.button.url)}" style="display:inline-block;background:#0b2e6f;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">${esc(opts.button.label)}</a></p>
         <p style="margin:0 0 12px;font-size:12px;color:#64748b;word-break:break-all">Or paste this link in your browser: ${esc(opts.button.url)}</p>`
      : ""
  }
</td></tr>
<tr><td style="padding:12px 24px 24px;font-size:12px;color:#94a3b8;line-height:1.5">${esc(opts.footnote ?? `This email was sent by ${APP_NAME}.`)}</td></tr>
</table>
</td></tr></table></body></html>`;
}

export function plainText(opts: { title: string; paragraphs: string[]; button?: { label: string; url: string }; details?: { label: string; value: string }[] }) {
  return [
    opts.title,
    "",
    ...opts.paragraphs,
    ...(opts.details ?? []).map((d) => `${d.label}: ${d.value}`),
    opts.button ? `\n${opts.button.label}: ${opts.button.url}` : "",
    "",
    `- ${APP_NAME}`,
  ].join("\n");
}
