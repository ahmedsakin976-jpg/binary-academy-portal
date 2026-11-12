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

const formatDate = (value: string | null) => value ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "long", year: "numeric" }).format(new Date(value.length === 10 ? `${value}T00:00:00+06:00` : value)) : "—";
const monthName = (value: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", month: "long", year: "numeric" }).format(new Date(`${value.slice(0, 7)}-01T00:00:00+06:00`));
const pct = (value: number | null) => value == null ? "Not enough data" : `${value.toFixed(1)}%`;
const bandName = (band: string | null) => band?.replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase()) ?? "Not enough data";

export function ProgressReport({ report, teacherComment, audience }: { report: MonthlyReportData; teacherComment: string; audience: "staff" | "student" | "guardian" }) {
  const change = report.current.index != null && report.previous_index != null ? report.current.index - report.previous_index : null;
  const attendance = report.current.attendance_counts;
  
  return (
    <>
      <style>{`
        @page { size: A4; margin: 12mm; }
        @media print {
          /* Force background colors to print and hide global navs if they exist */
          body { background-color: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          nav, aside, .no-print { display: none !important; }
          
          /* Flatten the report container to flow naturally on paper */
          .progress-report-print {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 auto !important;
            max-width: 100% !important;
          }
          
          /* Prevent cards from awkwardly splitting across two pages */
          .progress-report-print section, 
          .progress-report-print header,
          .progress-report-print footer {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>
      
      <article className="progress-report-print w-full max-w-4xl mx-auto rounded-[2.5rem] bg-white p-8 sm:p-12 border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] text-slate-800">
        
        {/* Header Section */}
        <header className="flex flex-col items-center text-center border-b-2 border-slate-50 pb-8 mb-8">
          <p className="text-xs font-black uppercase tracking-widest text-blue-600 mb-3">Binary Academy</p>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Monthly Progress Report</h1>
          <div className="mt-4 flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-sm font-bold text-slate-500">
            <span className="text-slate-900 text-base">{report.student_name}</span>
            {report.student_code && <span className="hidden sm:inline px-2 py-1 bg-slate-100 rounded-md tracking-wider font-mono">{report.student_code}</span>}
            <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full uppercase tracking-widest text-[10px]">{monthName(report.month)}</span>
          </div>
        </header>

        {/* Hero Metric: Student Index */}
        <section className="bg-slate-50 border border-slate-100 rounded-[2rem] p-6 sm:p-10 mb-8 flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
          <div>
            <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Student Index Score</h2>
            <div className="flex items-baseline justify-center sm:justify-start gap-4">
              <strong className="text-6xl sm:text-7xl font-black tracking-tighter text-slate-900">
                {report.current.index == null ? "—" : report.current.index.toFixed(1)}
              </strong>
              <span className="text-xl font-bold text-slate-300">/100</span>
            </div>
          </div>
          <div className="flex flex-col items-center sm:items-end">
             <span className={`px-4 py-2 rounded-xl text-sm font-black uppercase tracking-widest mb-2 ${report.current.enough_data ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'}`}>
               {bandName(report.current.band)}
             </span>
             <p className="text-xs font-bold text-slate-500">
               {change == null ? "No previous data to compare." : `${change > 0 ? "Up" : change < 0 ? "Down" : "Same"} ${Math.abs(change).toFixed(1)} points from last month`}
             </p>
             {!report.current.enough_data && <p className="text-[10px] text-red-500 mt-1 uppercase font-bold tracking-wider">Incomplete Data</p>}
          </div>
        </section>

        {/* 3-Column Grid for Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          
          {/* Attendance */}
          <section className="border border-slate-100 bg-white rounded-3xl p-6 shadow-sm">
            <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">Attendance</h2>
            <p className="text-4xl font-black text-slate-900 mb-4">{pct(report.current.attendance)}</p>
            <div className="grid grid-cols-2 gap-2 text-[10px] font-bold uppercase tracking-widest">
              <div className="bg-emerald-50 text-emerald-700 p-2 rounded-lg text-center">Present: <span className="text-sm block">{attendance.present}</span></div>
              <div className="bg-amber-50 text-amber-700 p-2 rounded-lg text-center">Late: <span className="text-sm block">{attendance.late}</span></div>
              <div className="bg-red-50 text-red-700 p-2 rounded-lg text-center">Absent: <span className="text-sm block">{attendance.absent}</span></div>
              <div className="bg-slate-100 text-slate-600 p-2 rounded-lg text-center">Excused: <span className="text-sm block">{attendance.excused}</span></div>
            </div>
          </section>

          {/* Topics (Strengths & Weaknesses) */}
          <section className="border border-slate-100 bg-white rounded-3xl p-6 shadow-sm lg:col-span-2 flex flex-col sm:flex-row gap-6">
            <div className="flex-1">
              <h2 className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mb-4 flex items-center gap-2">Doing Well In</h2>
              {report.strong_topics.length ? (
                <ul className="space-y-2">
                  {report.strong_topics.map((topic, index) => <li key={`${topic.topic}-${index}`} className="text-sm font-bold text-slate-700 bg-emerald-50/50 px-3 py-2 rounded-lg border border-emerald-100/50">{topic.topic}</li>)}
                </ul>
              ) : <p className="text-xs font-bold text-slate-400">More data needed.</p>}
            </div>
            <div className="flex-1">
              <h2 className="text-[10px] font-black uppercase tracking-widest text-amber-500 mb-4 flex items-center gap-2">Needs Practice</h2>
              {report.weak_topics.length ? (
                <ul className="space-y-2">
                  {report.weak_topics.map((topic, index) => <li key={`${topic.topic}-${index}`} className="text-sm font-bold text-slate-700 bg-amber-50/50 px-3 py-2 rounded-lg border border-amber-100/50">{topic.topic}</li>)}
                </ul>
              ) : <p className="text-xs font-bold text-slate-400">Keep up the steady practice.</p>}
            </div>
          </section>

        </div>

        {/* Exams & Quizzes Lists */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <section className="border border-slate-100 bg-white rounded-3xl p-6 shadow-sm">
            <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4 border-b border-slate-50 pb-2">Exam Results</h2>
            {report.exams.length ? (
              <ul className="space-y-3 mt-3">
                {report.exams.map((exam, index) => (
                  <li key={`${exam.title}-${exam.date}-${index}`} className="flex items-center justify-between text-sm">
                    <div>
                      <p className="font-bold text-slate-800">{exam.title}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{formatDate(exam.date)}</p>
                    </div>
                    <span className={`font-black px-3 py-1 rounded-lg ${exam.absent ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-700'}`}>
                      {exam.absent ? "Absent" : pct(exam.percent)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs font-bold text-slate-400 mt-4">No exam results recorded this month.</p>}
          </section>

          <section className="border border-slate-100 bg-white rounded-3xl p-6 shadow-sm">
            <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4 border-b border-slate-50 pb-2">Quiz Participation</h2>
            {report.quizzes.length ? (
              <ul className="space-y-3 mt-3">
                {report.quizzes.map((quiz, index) => (
                  <li key={`${quiz.title}-${index}`} className="flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-800">{quiz.title}</span>
                    <span className={`font-black px-3 py-1 rounded-lg ${!quiz.taken ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-700'}`}>
                      {quiz.taken ? pct(quiz.percent) : "Missed"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs font-bold text-slate-400 mt-4">No quizzes scheduled this month.</p>}
          </section>
        </div>

        {/* Teacher Note */}
        <section className="bg-blue-50/50 border-l-4 border-blue-500 rounded-r-2xl p-6 sm:p-8 mb-6">
          <h2 className="text-[10px] font-black uppercase tracking-widest text-blue-500 mb-3">Teacher's Note</h2>
          <p className="whitespace-pre-wrap text-sm font-medium text-slate-700 leading-relaxed italic">
            {teacherComment.trim() || "No teacher comment provided this month."}
          </p>
        </section>

        {/* Footer */}
        <footer className="text-center pt-6 border-t-2 border-slate-50">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            Report period ended {formatDate(report.period_end)} {audience !== "staff" ? " · Binary Academy" : ""}
          </p>
        </footer>

      </article>
    </>
  );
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
  
  if (loading) return <Card title="Monthly report"><Skeleton className="h-10 w-full"/><Skeleton className="mt-4 h-[500px] w-full rounded-[2.5rem]"/></Card>;
  if (error && !report) return <Card title="Monthly report"><div role="alert" className="text-sm text-red-600 bg-red-50 p-4 rounded-xl">{error}<Button variant="ghost" onClick={() => void load()} className="ml-4">Retry</Button></div></Card>;
  if (!report) return <EmptyState title="Monthly report unavailable" help="No report data is available for this student and month."/>;
  
  const confirmChange = () => { if (confirmPublish !== null) void persist(confirmPublish); setConfirmPublish(null); };
  const phone = guardianPhone?.replace(/\D/g, "");
  
  return (
    <div className="space-y-6">
      
      {/* Added print:hidden to prevent control panels from printing */}
      <div className="print:hidden no-print bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-lg font-black text-slate-900">Report Manager</h2>
        <Select aria-label="Report month" value={month} onChange={event => setMonth(event.target.value)} className="w-full sm:w-48 bg-slate-50 rounded-xl h-10 font-bold text-sm">
          {months.map(value => <option key={value} value={value}>{monthName(value)}</option>)}
        </Select>
      </div>

      {/* Added print:hidden to prevent the text box from printing */}
      <div className="print:hidden no-print bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-slate-100 space-y-6">
        {error && <p role="alert" className="p-4 bg-red-50 text-red-700 font-bold text-sm rounded-xl">{error}</p>}
        {notice && <p role="status" className="p-4 bg-emerald-50 text-emerald-700 font-bold text-sm rounded-xl">{notice}</p>}
        
        <Textarea label="Teacher comment" value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} helper={`${comment.length}/1000 characters`} className="bg-slate-50"/>
        
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
           <div className="flex flex-col gap-3">
             <div className="flex items-center gap-3">
               <Toggle checked={published} onChange={next => { if (next && !comment.trim() && !override) setError("A teacher comment is required unless you enable the override below."); else setConfirmPublish(next); }} label="Publish to student and guardian" disabled={saving}/>
               <span className={`text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full ${published ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{published ? "Published" : "Draft"}</span>
             </div>
             {!comment.trim() && !published && <Checkbox id="publish-without-comment" label="Publish without a comment" checked={override} onChange={event => setOverride(event.target.checked)}/>}
           </div>
           
           <Button type="button" onClick={() => void persist(false)} loading={saving} disabled={saving} className="bg-slate-900 text-white rounded-xl h-12 px-6">Save draft</Button>
        </div>

        <div className="flex flex-wrap gap-3 pt-6 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={() => window.print()} className="rounded-xl">Print Report</Button>
          <Button type="button" variant="secondary" onClick={() => void copyWhatsApp()} className="rounded-xl">Copy WhatsApp Summary</Button>
          {phone && <a className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 hover:bg-emerald-200 px-4 text-sm font-bold transition-colors" href={`https://wa.me/88${phone}`} target="_blank" rel="noreferrer">Open WhatsApp</a>}
        </div>
      </div>

      {/* The Report itself (this is the only thing that prints) */}
      <ProgressReport report={{ ...report, student_name: studentName || report.student_name, student_code: studentCode ?? report.student_code }} teacherComment={comment} audience="staff"/>
      
      <ConfirmDialog open={confirmPublish !== null} onOpenChange={open => { if (!open) setConfirmPublish(null); }} title={confirmPublish ? "Publish report?" : "Unpublish report?"} description={confirmPublish ? "The student and guardian will be able to view this report." : "The student and guardian will no longer be able to view this report."} onConfirm={confirmChange} loading={saving} confirmLabel={confirmPublish ? "Publish" : "Unpublish"}>
        {confirmPublish && !comment.trim() && <p className="text-sm font-bold text-amber-600 mt-2 bg-amber-50 p-3 rounded-lg">This report has no teacher comment. Publishing without one was explicitly allowed.</p>}
      </ConfirmDialog>
    </div>
  );
}