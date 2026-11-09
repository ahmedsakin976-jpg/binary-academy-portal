import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, Select, Skeleton, Textarea, Toggle } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

export type MonthlyReportData = {
  student_name: string; student_code: string | null; month: string; period_end: string;
  current: { index: number | null; band: string | null; exam: number | null; quiz: number | null; attendance: number | null; consistency: number | null; exam_count: number; quiz_taken: number; quiz_total: number; attendance_counts: { present: number; late: number; absent: number; excused: number }; quiz_participation: number | null; attendance_regularity: number | null; focus: string | null; enough_data: boolean };
  previous_index: number | null;
  exams: { title: string; date: string; exam_type: string; marks: number | null; total: number | null; percent: number | null; absent: boolean }[];
  quizzes: { title: string; closed_on: string | null; taken: boolean; percent: number | null }[];
  weak_topics: { topic: string; score: number | null }[]; strong_topics: { topic: string; score: number | null }[];
};

const formatDate = (value: string | null) => value ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value.length === 10 ? `${value}T00:00:00+06:00` : value)) : "—";
const monthName = (value: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", month: "long", year: "numeric" }).format(new Date(`${value.slice(0, 7)}-01T00:00:00+06:00`));
const pct = (value: number | null) => value == null ? "Not enough data" : `${value.toFixed(1)}%`;
const bandName = (band: string | null) => band?.replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase()) ?? "Not enough data";

export function ProgressReport({ report, teacherComment, audience }: { report: MonthlyReportData; teacherComment: string; audience: "staff" | "student" | "guardian" }) {
  const change = report.current.index != null && report.previous_index != null ? report.current.index - report.previous_index : null;
  const attendance = report.current.attendance_counts;
  return <>
    <style>{`@page{size:A4;margin:14mm}@media print{body *{visibility:hidden!important}.progress-report-print,.progress-report-print *{visibility:visible!important}.progress-report-print{position:absolute!important;inset:0!important;width:100%!important;background:#fff!important;color:#111!important;padding:0!important;border:0!important;box-shadow:none!important}.progress-report-print button,.progress-report-print nav{display:none!important}body{background:#fff!important;color:#111!important}}`}</style>
    <article className="progress-report-print space-y-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--text-primary)] md:p-7">
      <header className="border-b border-[var(--border)] pb-4"><p className="text-lg font-bold">Binary Academy</p><h1 className="mt-2 text-2xl font-semibold">Monthly Progress Report</h1><p className="mt-1 text-base">{report.student_name} {report.student_code ? `· ${report.student_code}` : ""}</p><p className="text-sm text-[var(--text-secondary)]">{monthName(report.month)}</p></header>
      <section><h2 className="font-semibold">Student Index</h2><div className="mt-1 flex flex-wrap items-baseline gap-2"><strong className="text-3xl">{report.current.index == null ? "—" : report.current.index.toFixed(1)}<span className="text-base">/100</span></strong><Badge tone={report.current.enough_data ? "info" : "neutral"}>{bandName(report.current.band)}</Badge></div><p className="mt-1 text-sm text-[var(--text-secondary)]">{change == null ? "Not enough data to compare with last month." : `${change > 0 ? "Up" : change < 0 ? "Down" : "Same"} ${Math.abs(change).toFixed(1)} points from last month.`}</p>{!report.current.enough_data && <p className="mt-1 text-sm">Not enough data to calculate a complete index.</p>}</section>
      <section><h2 className="font-semibold">Attendance</h2><p className="text-sm">{pct(report.current.attendance)}</p><p className="text-sm text-[var(--text-secondary)]">Present {attendance.present} · Late {attendance.late} · Absent {attendance.absent} · Excused {attendance.excused}</p></section>
      <section><h2 className="font-semibold">Exams</h2>{report.exams.length ? <ul className="mt-1 space-y-1">{report.exams.map((exam, index) => <li key={`${exam.title}-${exam.date}-${index}`} className="flex flex-wrap justify-between gap-2 text-sm"><span>{exam.title} · {formatDate(exam.date)}</span><span>{exam.absent ? "Absent" : pct(exam.percent)}</span></li>)}</ul> : <p className="text-sm text-[var(--text-secondary)]">No exam results recorded this month.</p>}</section>
      <section><h2 className="font-semibold">Quizzes</h2>{report.quizzes.length ? <ul className="mt-1 space-y-1">{report.quizzes.map((quiz, index) => <li key={`${quiz.title}-${index}`} className="flex flex-wrap justify-between gap-2 text-sm"><span>{quiz.title}</span><span>{quiz.taken ? pct(quiz.percent) : "Not taken"}</span></li>)}</ul> : <p className="text-sm text-[var(--text-secondary)]">No quizzes scheduled this month.</p>}</section>
      <section className="grid gap-4 sm:grid-cols-2"><div><h2 className="font-semibold">Doing well in</h2>{report.strong_topics.length ? <ul className="mt-1 list-inside list-disc text-sm">{report.strong_topics.map((topic, index) => <li key={`${topic.topic}-${index}`}>{topic.topic}</li>)}</ul> : <p className="text-sm text-[var(--text-secondary)]">Strengths will become clearer with more practice.</p>}</div><div><h2 className="font-semibold">Topics to practise</h2>{report.weak_topics.length ? <ul className="mt-1 list-inside list-disc text-sm">{report.weak_topics.map((topic, index) => <li key={`${topic.topic}-${index}`}>{topic.topic}</li>)}</ul> : <p className="text-sm text-[var(--text-secondary)]">Keep up the steady practice across topics.</p>}</div></section>
      <section className="border-t border-[var(--border)] pt-4"><h2 className="font-semibold">Teacher’s note</h2><p className="mt-1 whitespace-pre-wrap text-sm">{teacherComment.trim() || "No teacher comment provided."}</p></section>
      <p className="border-t border-[var(--border)] pt-3 text-xs text-[var(--text-secondary)]">Report period ended {formatDate(report.period_end)}{audience !== "staff" ? " · Shared by Binary Academy" : ""}</p>
    </article>
  </>;
}

export function StaffProgressReport({ studentId, studentName, studentCode, guardianPhone: suppliedGuardianPhone }: { studentId: string; studentName: string; studentCode: string | null; guardianPhone?: string | null }) {
  const [guardianPhone, setGuardianPhone] = useState(suppliedGuardianPhone ?? null);
  useEffect(() => { if (suppliedGuardianPhone !== undefined) { setGuardianPhone(suppliedGuardianPhone); return; } let active = true; void supabase.from("students").select("guardian_phone").eq("id", studentId).maybeSingle().then(({ data }) => { if (active) setGuardianPhone(data?.guardian_phone ?? null); }); return () => { active = false; }; }, [studentId, suppliedGuardianPhone]);
  const today = useMemo(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).format(new Date()), []);
  const [month, setMonth] = useState(today);
  const [report, setReport] = useState<MonthlyReportData | null>(null);
  const [comment, setComment] = useState("");
  const [published, setPublished] = useState(false);
  const [override, setOverride] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const months = useMemo(() => Array.from({ length: 7 }, (_, index) => { const date = new Date(`${today}-01T00:00:00+06:00`); date.setMonth(date.getMonth() - index); return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).format(date); }), [today]);

  const load = useCallback(async () => {
    setLoading(true); setError(""); setNotice("");
    const [reportResult, savedResult] = await Promise.all([
      supabase.rpc("student_monthly_report", { p_student_id: studentId, p_month: `${month}-01` }),
      supabase.from("student_reports").select("teacher_comment, published").eq("student_id", studentId).eq("report_month", `${month}-01`).maybeSingle(),
    ]);
    if (reportResult.error || savedResult.error) { setError("Could not load the monthly report. Please try again."); setLoading(false); return; }
    setReport(reportResult.data as MonthlyReportData);
    setComment(savedResult.data?.teacher_comment ?? ""); setPublished(savedResult.data?.published ?? false); setOverride(false); setLoading(false);
  }, [studentId, month]);
  useEffect(() => { void load(); }, [load]);

  const persist = async (nextPublished: boolean) => {
    if (comment.length > 1000) { setError("Teacher comment must be 1000 characters or fewer."); return; }
    if (nextPublished && !comment.trim() && !override) { setError("Add a teacher comment, or select the override to publish without one."); return; }
    setSaving(true); setError(""); setNotice("");
    const { error: saveError } = await supabase.from("student_reports").upsert({ student_id: studentId, report_month: `${month}-01`, teacher_comment: comment.trim(), published: nextPublished }, { onConflict: "student_id,report_month" });
    if (saveError) setError("Could not save the report. Please try again.");
    else { setPublished(nextPublished); setNotice(nextPublished ? "Report published to the student and guardian." : "Draft saved."); }
    setSaving(false);
  };

  const copyWhatsApp = async () => {
    if (!report) return;
    const current = report.current;
    const delta = current.index != null && report.previous_index != null ? current.index - report.previous_index : null;
    const movement = delta == null ? "not enough data to compare with last month" : `${delta > 0 ? "up" : delta < 0 ? "down" : "same"} ${Math.abs(delta).toFixed(1)} points from last month`;
    const summary = `Assalamu alaikum. Monthly progress for ${studentName} (${monthName(month)}). Student Index: ${current.index == null ? "not enough data" : `${current.index.toFixed(1)}/100 (${bandName(current.band)})`}, ${movement}. Attendance ${pct(current.attendance)}. ${current.exam_count} exams, ${current.quiz_taken} of ${current.quiz_total} quizzes taken. Teacher's note: ${comment.trim() || "No comment provided"}. - Binary Academy`;
    try { await navigator.clipboard.writeText(summary); setNotice("WhatsApp summary copied."); } catch { setError("Could not copy the summary. Check clipboard permissions and try again."); }
  };

  if (loading) return <Card title="Monthly report"><Skeleton className="h-10 w-full"/><Skeleton className="mt-3 h-60 w-full"/></Card>;
  if (error && !report) return <Card title="Monthly report"><div role="alert" className="text-sm text-[var(--status-danger-text)]">{error}<Button variant="ghost" onClick={() => void load()}>Retry</Button></div></Card>;
  if (!report) return <EmptyState title="Monthly report unavailable" help="No report data is available for this student and month."/>;
  const confirmChange = () => { if (confirmPublish !== null) void persist(confirmPublish); setConfirmPublish(null); };
  const phone = guardianPhone?.replace(/\D/g, "");
  return <div className="space-y-4">
    <Card title="Monthly progress report" action={<Select aria-label="Report month" value={month} onChange={event => setMonth(event.target.value)}>{months.map(value => <option key={value} value={value}>{monthName(value)}</option>)}</Select>}>
      {error && <p role="alert" className="mb-3 text-sm text-[var(--status-danger-text)]">{error}</p>}{notice && <p role="status" className="mb-3 text-sm text-[var(--status-success-text)]">{notice}</p>}
      <div className="space-y-3"><Textarea label="Teacher comment" value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} helper={`${comment.length}/1000 characters`}/><Button type="button" onClick={() => void persist(false)} loading={saving} disabled={saving}>Save draft</Button>
      <div className="flex flex-wrap items-center gap-3"><Toggle checked={published} onChange={next => { if (next && !comment.trim() && !override) setError("A teacher comment is required unless you enable the override below."); else setConfirmPublish(next); }} label="Publish to student and guardian" disabled={saving}/><span className="text-sm text-[var(--text-secondary)]">{published ? "Published" : "Draft"}</span></div>
      {!comment.trim() && !published && <Checkbox id="publish-without-comment" label="Publish without a comment" checked={override} onChange={event => setOverride(event.target.checked)}/>}
      <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" onClick={() => window.print()}>Print</Button><Button type="button" variant="secondary" onClick={() => void copyWhatsApp()}>Copy WhatsApp summary</Button>{phone && <a className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[var(--accent-700)] underline" href={`https://wa.me/88${phone}`} target="_blank" rel="noreferrer">Open WhatsApp</a>}</div></div>
    </Card>
    <ProgressReport report={{ ...report, student_name: studentName || report.student_name, student_code: studentCode ?? report.student_code }} teacherComment={comment} audience="staff"/>
    <ConfirmDialog open={confirmPublish !== null} onOpenChange={open => { if (!open) setConfirmPublish(null); }} title={confirmPublish ? "Publish report?" : "Unpublish report?"} description={confirmPublish ? "The student and guardian will be able to view this report." : "The student and guardian will no longer be able to view this report."} onConfirm={confirmChange} loading={saving} confirmLabel={confirmPublish ? "Publish" : "Unpublish"}>
      {confirmPublish && !comment.trim() && <p className="text-sm text-[var(--status-warning-text)]">This report has no teacher comment. Publishing without one was explicitly allowed.</p>}
    </ConfirmDialog>
  </div>;
}
