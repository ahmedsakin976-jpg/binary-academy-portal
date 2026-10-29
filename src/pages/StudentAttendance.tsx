import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { useStudentPortal } from "@/student/StudentPortal";
import { formatDhakaDate, monthDayCount, monthEnd, monthMondayOffset, monthTitle, shiftMonth, todayInDhaka } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Status = "present" | "absent" | "late" | "excused";
type Summary = { total_days: number; present: number; late: number; absent: number; excused: number };
type AttendanceDay = { attendance_date: string; status: Status };
const palette: Record<Status, { label: string; classes: string }> = {
  present: { label: "Present", classes: "bg-emerald-500 text-white" },
  absent: { label: "Absent", classes: "bg-red-500 text-white" },
  late: { label: "Late", classes: "bg-amber-400 text-amber-950" },
  excused: { label: "Excused", classes: "bg-blue-500 text-white" },
};
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function StudentAttendance() {
  const { user, profile, loading: authLoading } = useAuth();
  const { data: portalData, loading: portalLoading, error: portalError } = useStudentPortal();
  const studentId = portalData.student?.id;
  const [month, setMonth] = useState(todayInDhaka().slice(0, 7));
  const [summary, setSummary] = useState<Summary>({ total_days: 0, present: 0, late: 0, absent: 0, excused: 0 });
  const [days, setDays] = useState<Record<string, Status>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!studentId) { setLoading(false); return; }
    let active = true;
    const loadAttendance = async () => {
      setLoading(true); setError("");
      const monthStart = `${month}-01`;
      const [summaryResult, daysResult] = await Promise.all([
        supabase.from("attendance_summary").select("batch_id, student_id, total_days, present, late, absent, excused").eq("student_id", studentId),
        supabase.from("attendance").select("attendance_date, status").eq("student_id", studentId).gte("attendance_date", monthStart).lte("attendance_date", monthEnd(monthStart)).order("attendance_date"),
      ]);
      if (!active) return;
      if (summaryResult.error || daysResult.error) {
        setError(summaryResult.error?.message ?? daysResult.error?.message ?? "Could not load your attendance.");
        setLoading(false); setLoaded(false); return;
      }
      const summaries = (summaryResult.data ?? []) as Summary[];
      const totals = summaries.reduce((all, row) => ({
        total_days: all.total_days + Number(row.total_days ?? 0), present: all.present + Number(row.present ?? 0),
        late: all.late + Number(row.late ?? 0), absent: all.absent + Number(row.absent ?? 0), excused: all.excused + Number(row.excused ?? 0),
      }), { total_days: 0, present: 0, late: 0, absent: 0, excused: 0 });
      const dayStatuses: Record<string, Status> = {};
      for (const row of (daysResult.data ?? []) as AttendanceDay[]) dayStatuses[row.attendance_date] = row.status;
      setSummary(totals); setDays(dayStatuses); setLoaded(true); setLoading(false);
    };
    void loadAttendance();
    return () => { active = false; };
  }, [studentId, month, reload]);

  const dayCells = useMemo(() => {
    const count = monthDayCount(month);
    return Array.from({ length: monthMondayOffset(month) + count }, (_, index) => index < monthMondayOffset(month) ? null : index - monthMondayOffset(month) + 1);
  }, [month]);
  const denominator = summary.total_days - summary.excused;
  const percentage = denominator > 0 ? (summary.present + summary.late) / denominator * 100 : 0;
  const todayMonth = todayInDhaka().slice(0, 7);

  if (authLoading || portalLoading) return <main className="grid min-h-60 place-items-center"><LoaderCircle className="animate-spin text-blue-600"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  if (!studentId) return <section className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{portalError || "Student profile not found. Please contact Binary Academy."}</section>;

  return <section className="mx-auto max-w-5xl space-y-5"><header><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Student portal</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">My attendance <span className="text-sm font-medium text-slate-400">আমার উপস্থিতি</span></h1><p className="mt-1 text-sm text-slate-500">Your attendance record is read-only.</p></header>
    {portalError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{portalError}</div>}
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><span>{error}</span><button onClick={() => setReload(value => value + 1)} className="min-h-11 px-2 font-bold underline">Retry</button></div>}
    {loading ? <div className="grid min-h-40 place-items-center rounded-2xl bg-white"><LoaderCircle className="animate-spin text-blue-600"/></div> : <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5"><article className="col-span-2 rounded-2xl bg-blue-700 p-4 text-white sm:col-span-1"><p className="text-xs font-semibold text-blue-100">Attendance</p><p className="mt-1 text-3xl font-bold">{percentage.toFixed(1)}%</p><p className="mt-1 text-xs text-blue-100">{summary.present + summary.late} of {denominator} attended</p></article><Metric label="Present" count={summary.present} tone="emerald"/><Metric label="Late" count={summary.late} tone="amber"/><Metric label="Absent" count={summary.absent} tone="red"/><Metric label="Excused" count={summary.excused} tone="blue"/></div>
      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6"><div className="mb-5 flex items-center justify-between gap-2"><div><h2 className="text-lg font-bold">Monthly calendar</h2><p className="text-sm text-slate-500">{monthTitle(month)}</p></div><div className="flex gap-2"><button aria-label="Previous month" onClick={() => setMonth(value => shiftMonth(value, -1))} className="grid min-h-11 min-w-11 place-items-center rounded-xl border text-slate-700 hover:bg-slate-50"><ChevronLeft size={19}/></button><button aria-label="Next month" disabled={month >= todayMonth} onClick={() => setMonth(value => shiftMonth(value, 1))} className="grid min-h-11 min-w-11 place-items-center rounded-xl border text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={19}/></button></div></div>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">{weekdays.map(day => <div key={day} className="py-2 text-center text-xs font-bold text-slate-500">{day}</div>)}{dayCells.map((day, index) => { if (!day) return <div aria-hidden="true" key={`empty-${index}`} className="min-h-11"/>; const key = `${month}-${String(day).padStart(2, "0")}`; const status = days[key]; const color = status ? palette[status] : null; return <div key={key} title={status ? `${formatDhakaDate(key)} · ${color?.label}` : formatDhakaDate(key)} className={`grid aspect-square min-h-10 place-items-center rounded-xl text-sm font-semibold ${color ? color.classes : "bg-slate-50 text-slate-600"}`}>{day}</div>; })}</div>
        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2">{Object.entries(palette).map(([status, style]) => <div key={status} className="flex items-center gap-2 text-xs font-medium text-slate-600"><span className={`h-3 w-3 rounded-full ${style.classes.split(" ")[0]}`}/>{style.label}</div>)}<div className="flex items-center gap-2 text-xs font-medium text-slate-600"><span className="h-3 w-3 rounded-full bg-slate-100"/>No record</div></div>
        {loaded && !Object.keys(days).length && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-500">No attendance records for {monthTitle(month)}.</p>}
      </section>
    </>}
  </section>;
}

function Metric({ label, count, tone }: { label: string; count: number; tone: "emerald" | "amber" | "red" | "blue" }) { const color = tone === "emerald" ? "border-emerald-100 bg-emerald-50 text-emerald-900" : tone === "amber" ? "border-amber-100 bg-amber-50 text-amber-900" : tone === "red" ? "border-red-100 bg-red-50 text-red-900" : "border-blue-100 bg-blue-50 text-blue-900"; return <article className={`rounded-2xl border p-4 ${color}`}><p className="text-xs font-semibold opacity-75">{label}</p><p className="mt-1 text-2xl font-bold">{count}</p></article>; }
