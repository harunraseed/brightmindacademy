import "server-only";
import {
  Circle,
  G,
  Document,
  Image,
  Line,
  Page,
  Polyline,
  Rect,
  renderToBuffer,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { LOGO_PNG_DATA_URI } from "@/lib/brand/logo-data";
import { APP_NAME, APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";
import type { StudentReport } from "./build";

const C = {
  navy: "#0b2e6f",
  blue: "#1d4ed8",
  gold: "#e0a11b",
  ink: "#0f172a",
  body: "#334155",
  muted: "#64748b",
  line: "#e2e8f0",
  soft: "#f8fafc",
  emerald: "#047857",
  amber: "#b45309",
  rose: "#be123c",
  sky: "#0369a1",
};

const TONE: Record<string, string> = { emerald: C.emerald, sky: C.sky, amber: C.amber, rose: C.rose, slate: C.muted };

const s = StyleSheet.create({
  page: { paddingTop: 0, paddingBottom: 48, paddingHorizontal: 0, fontFamily: "Helvetica", fontSize: 9.5, color: C.body },
  header: { backgroundColor: C.navy, paddingVertical: 18, paddingHorizontal: 32, flexDirection: "row", alignItems: "center" },
  logo: { width: 54, height: 54, borderRadius: 27, backgroundColor: "#ffffff" },
  hTitle: { color: "#ffffff", fontSize: 16, fontFamily: "Helvetica-Bold" },
  hSub: { color: "#bfdbfe", fontSize: 9.5, marginTop: 2 },
  goldBar: { height: 4, backgroundColor: C.gold, marginBottom: 12 },
  body: { paddingHorizontal: 32, paddingTop: 4 },
  studentRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 14 },
  name: { fontSize: 15, fontFamily: "Helvetica-Bold", color: C.ink },
  meta: { fontSize: 9.5, color: C.muted, marginTop: 2 },
  kpis: { flexDirection: "row", gap: 8, marginBottom: 16 },
  kpi: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 10 },
  kpiLabel: { fontSize: 8, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  kpiValue: { fontSize: 17, fontFamily: "Helvetica-Bold", color: C.ink, marginTop: 4 },
  kpiHint: { fontSize: 8, color: C.muted, marginTop: 2 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", color: C.navy, marginBottom: 6, marginTop: 4 },
  section: { marginBottom: 14 },
  twoCol: { flexDirection: "row", gap: 12, marginBottom: 14 },
  col: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 10 },
  th: { flexDirection: "row", backgroundColor: C.soft, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 5, paddingHorizontal: 6 },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderColor: C.line, paddingVertical: 5, paddingHorizontal: 6 },
  thText: { fontSize: 8, color: C.muted, fontFamily: "Helvetica-Bold", textTransform: "uppercase" },
  empty: { fontSize: 9, color: C.muted, paddingVertical: 6 },
  remarkBox: { borderLeftWidth: 3, borderColor: C.gold, backgroundColor: C.soft, padding: 10, borderRadius: 4, marginBottom: 6 },
  remarkLabel: { fontSize: 8, color: C.muted, fontFamily: "Helvetica-Bold", textTransform: "uppercase", marginBottom: 3 },
  footer: { position: "absolute", bottom: 18, left: 32, right: 32, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: C.muted },
});

const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v)}%`);
const ATT_LABEL: Record<string, string> = { present: "Present", late: "Late", absent: "Absent", excused: "Excused" };
const HW_LABEL: Record<string, string> = {
  pending: "To do",
  overdue: "Not submitted",
  submitted: "Submitted",
  approved: "Approved",
  needs_revision: "Redo",
  rejected: "Not approved",
};
const HW_COLOR: Record<string, string> = {
  pending: C.muted,
  overdue: C.rose,
  submitted: C.sky,
  approved: C.emerald,
  needs_revision: C.amber,
  rejected: C.rose,
};

function Kpi({ label, value, hint, color }: { label: string; value: string; hint?: string; color?: string }) {
  return (
    <View style={s.kpi}>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={[s.kpiValue, color ? { color } : {}]}>{value}</Text>
      {hint ? <Text style={s.kpiHint}>{hint}</Text> : null}
    </View>
  );
}

function TrendChart({ data }: { data: StudentReport["trend"] }) {
  const W = 250;
  const H = 120;
  const L = 24;
  const B = 16;
  const T = 8;
  const R = 8;
  if (!data.length) return <Text style={s.empty}>No marked tests yet.</Text>;
  const step = data.length > 1 ? (W - L - R) / (data.length - 1) : 0;
  const x = (i: number) => (data.length > 1 ? L + i * step : (W - L - R) / 2 + L);
  const y = (v: number) => T + (H - T - B) * (1 - Math.max(0, Math.min(100, v)) / 100);
  return (
    <Svg width={W} height={H}>
      {[0, 50, 100].map((g) => (
        <Line key={g} x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke={C.line} strokeWidth={0.75} />
      ))}
      {[0, 50, 100].map((g) => (
        <Text key={`t${g}`} x={2} y={y(g) + 3} style={{ fontSize: 7, fill: C.muted }}>
          {`${g}%`}
        </Text>
      ))}
      {data.length > 1 && (
        <Polyline points={data.map((d, i) => `${x(i)},${y(d.percent)}`).join(" ")} stroke={C.blue} strokeWidth={2} fill="none" />
      )}
      {data.map((d, i) => (
        <Circle key={i} cx={x(i)} cy={y(d.percent)} r={3.2} fill={C.blue} stroke="#ffffff" strokeWidth={1.2} />
      ))}
      {data.map((d, i) =>
        i === data.length - 1 || data.length <= 4 ? (
          <Text key={`l${i}`} x={x(i) - 8} y={y(d.percent) - 6} style={{ fontSize: 7, fill: C.ink }}>
            {`${Math.round(d.percent)}%`}
          </Text>
        ) : null,
      )}
      {data.map((d, i) => (
        <Text key={`d${i}`} x={x(i) - 9} y={H - 3} style={{ fontSize: 6.5, fill: C.muted }}>
          {d.date.slice(8, 10) + "/" + d.date.slice(5, 7)}
        </Text>
      ))}
    </Svg>
  );
}

function SubjectBars({ data }: { data: StudentReport["subjects"] }) {
  if (!data.length) return <Text style={s.empty}>No subject marks yet.</Text>;
  const rows = data.slice(0, 6);
  const W = 250;
  const labelW = 78;
  const barMax = W - labelW - 34;
  return (
    <Svg width={W} height={rows.length * 18 + 4}>
      {rows.map((r, i) => (
        <G key={r.subject}>
          <Text x={0} y={i * 18 + 11} style={{ fontSize: 8, fill: C.body }}>
            {r.subject.length > 16 ? `${r.subject.slice(0, 15)}.` : r.subject}
          </Text>
          <Rect x={labelW} y={i * 18 + 3} width={barMax} height={9} rx={4} fill={C.soft} />
          <Rect x={labelW} y={i * 18 + 3} width={Math.max(4, (barMax * r.percent) / 100)} height={9} rx={4} fill={C.blue} />
          <Text x={labelW + barMax + 4} y={i * 18 + 11} style={{ fontSize: 8, fill: C.ink }}>
            {`${Math.round(r.percent)}%`}
          </Text>
        </G>
      ))}
    </Svg>
  );
}

function Table<T>({
  cols,
  rows,
  empty,
}: {
  cols: { label: string; flex: number; render: (r: T) => string; color?: (r: T) => string | undefined; bold?: boolean }[];
  rows: T[];
  empty: string;
}) {
  if (!rows.length) return <Text style={s.empty}>{empty}</Text>;
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 6 }}>
      <View style={s.th} fixed>
        {cols.map((c) => (
          <Text key={c.label} style={[s.thText, { flex: c.flex }]}>
            {c.label}
          </Text>
        ))}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={[s.tr, i === rows.length - 1 ? { borderBottomWidth: 0 } : {}]} wrap={false}>
          {cols.map((c) => (
            <Text
              key={c.label}
              style={[{ flex: c.flex, fontSize: 9 }, c.color?.(r) ? { color: c.color(r) } : {}, c.bold ? { fontFamily: "Helvetica-Bold" } : {}]}
            >
              {c.render(r)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export function ReportDocument({ report }: { report: StudentReport }) {
  const r = report;
  const kind = r.period.type === "week" ? "Weekly" : "Monthly";
  const tz = APP_TIMEZONE;
  return (
    <Document
      title={`${r.student.full_name} - ${kind} report - ${r.period.label}`}
      author={APP_NAME}
      subject={`${kind} progress report`}
      creator={APP_NAME}
      producer={APP_NAME}
    >
      <Page size="A4" style={s.page}>
        <View style={s.header} fixed>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
          <Image src={LOGO_PNG_DATA_URI} style={s.logo} />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={s.hTitle}>{APP_NAME}</Text>
            <Text style={s.hSub}>{`${kind} Progress Report  |  ${r.period.label}`}</Text>
          </View>
        </View>
        <View style={s.goldBar} fixed />

        <View style={s.body}>
          <View style={s.studentRow}>
            <View>
              <Text style={s.name}>{r.student.full_name}</Text>
              <Text style={s.meta}>{`Grade ${r.student.grade}  |  ${r.student.board}  |  ${r.student.subjects.join(", ")}`}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={s.kpiLabel}>Overall</Text>
              <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold", color: TONE[r.overall.tone], marginTop: 3 }}>{r.overall.band}</Text>
              <Text style={s.meta}>{r.overall.percent === null ? "" : `Score ${pct(r.overall.percent)}`}</Text>
            </View>
          </View>

          <View style={s.kpis}>
            <Kpi
              label="Attendance"
              value={pct(r.attendance.percent)}
              hint={`${r.attendance.present + r.attendance.late} of ${r.attendance.present + r.attendance.late + r.attendance.absent} classes`}
            />
            <Kpi label="Homework done" value={pct(r.homework.completionPercent)} hint={`${r.homework.submitted} of ${r.homework.assigned} handed in`} />
            <Kpi label="Test average" value={pct(r.tests.averagePercent)} hint={`${r.tests.items.length} test${r.tests.items.length === 1 ? "" : "s"} this ${r.period.type}`} />
            <Kpi label="Approved work" value={String(r.homework.approved)} hint={`${r.homework.missing} missing`} />
          </View>

          <View style={s.twoCol} wrap={false}>
            <View style={s.col}>
              <Text style={s.h2}>Performance trend (last tests)</Text>
              <TrendChart data={r.trend} />
            </View>
            <View style={s.col}>
              <Text style={s.h2}>Subject averages (6 months)</Text>
              <SubjectBars data={r.subjects} />
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.h2}>Tests</Text>
            <Table
              rows={r.tests.items}
              empty={`No tests this ${r.period.type}.`}
              cols={[
                { label: "Test", flex: 3, render: (t) => t.title, bold: true },
                { label: "Subject", flex: 2, render: (t) => t.subject },
                { label: "Date", flex: 1.5, render: (t) => formatDateInTz(`${t.date}T12:00:00Z`, "d MMM", "UTC") },
                { label: "Marks", flex: 1.4, render: (t) => (t.absent ? "Absent" : `${formatMarks(t.marks)} / ${formatMarks(t.max)}`) },
                {
                  label: "Score",
                  flex: 1,
                  render: (t) => pct(t.percent),
                  color: (t) => (t.percent === null ? C.muted : t.percent >= 70 ? C.emerald : t.percent >= 50 ? C.amber : C.rose),
                  bold: true,
                },
              ]}
            />
          </View>

          <View style={s.section}>
            <Text style={s.h2}>Homework</Text>
            <Table
              rows={r.homework.items}
              empty={`No homework was due this ${r.period.type}.`}
              cols={[
                { label: "Homework", flex: 3.2, render: (h) => h.title, bold: true },
                { label: "Subject", flex: 1.8, render: (h) => h.subject },
                { label: "Due", flex: 1.4, render: (h) => formatDateInTz(h.due_at, "d MMM", tz) },
                { label: "Status", flex: 1.6, render: (h) => `${HW_LABEL[h.state]}${h.late ? " (late)" : ""}`, color: (h) => HW_COLOR[h.state] },
                { label: "Score", flex: 1, render: (h) => (h.score === null ? "-" : `${formatMarks(h.score)}${h.max_score ? ` / ${formatMarks(h.max_score)}` : ""}`) },
              ]}
            />
          </View>

          <View style={s.section}>
            <Text style={s.h2}>Classes and attendance</Text>
            {r.attendance.cancelledByTeacher || r.attendance.compensation ? (
              <Text style={[s.meta, { marginBottom: 6, marginTop: 0 }]}>
                {[
                  r.attendance.compensation ? `${r.attendance.compensation} compensation class${r.attendance.compensation === 1 ? "" : "es"} held` : "",
                  r.attendance.cancelledByTeacher ? `${r.attendance.cancelledByTeacher} class${r.attendance.cancelledByTeacher === 1 ? "" : "es"} cancelled by the teacher (not counted)` : "",
                ]
                  .filter(Boolean)
                  .join("  |  ")}
              </Text>
            ) : null}
            <Table
              rows={r.classes}
              empty={`No classes this ${r.period.type}.`}
              cols={[
                { label: "Date", flex: 1.6, render: (c) => formatDateInTz(c.start, "EEE d MMM", tz) },
                { label: "Subject", flex: 1.8, render: (c) => `${c.subject ?? "-"}${c.kind === "compensation" ? " (comp.)" : c.kind === "extra" ? " (extra)" : ""}` },
                { label: "Topic covered", flex: 4.2, render: (c) => (c.missed ? "Class missed" : (c.topic ?? "-")) },
                {
                  label: "Attendance",
                  flex: 1.4,
                  render: (c) => (c.attendance ? ATT_LABEL[c.attendance]! : "Not marked"),
                  color: (c) => (c.attendance === "absent" ? C.rose : c.attendance === "late" ? C.amber : c.attendance ? C.emerald : C.muted),
                },
              ]}
            />
          </View>

          <View style={s.section} wrap={false}>
            <Text style={s.h2}>Teacher&apos;s remarks</Text>
            {r.remarks && (r.remarks.summary || r.remarks.strengths || r.remarks.improvements) ? (
              <>
                {r.remarks.summary ? (
                  <View style={s.remarkBox}>
                    <Text style={s.remarkLabel}>Summary</Text>
                    <Text>{r.remarks.summary}</Text>
                  </View>
                ) : null}
                {r.remarks.strengths ? (
                  <View style={s.remarkBox}>
                    <Text style={s.remarkLabel}>Strengths</Text>
                    <Text>{r.remarks.strengths}</Text>
                  </View>
                ) : null}
                {r.remarks.improvements ? (
                  <View style={s.remarkBox}>
                    <Text style={s.remarkLabel}>To work on</Text>
                    <Text>{r.remarks.improvements}</Text>
                  </View>
                ) : null}
              </>
            ) : (
              <Text style={s.empty}>No remarks added for this {r.period.type}.</Text>
            )}
          </View>
        </View>

        <View style={s.footer} fixed>
          <Text>{`${APP_NAME}  |  Generated ${formatDateInTz(r.generatedAt, "d MMM yyyy, h:mm a", tz)}  |  Private: for the student and parents`}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function renderReportPdf(report: StudentReport): Promise<Buffer> {
  return renderToBuffer(<ReportDocument report={report} />);
}

export function reportFileName(report: StudentReport): string {
  const name = report.student.full_name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${name}-${report.period.type === "week" ? "weekly" : "monthly"}-report-${report.period.start}.pdf`;
}
