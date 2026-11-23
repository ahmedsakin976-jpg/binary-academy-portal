import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, CalendarDays, AlertTriangle } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { useStudentPortal } from "@/student/StudentPortal";
import { Skeleton } from "@/components/design-system";
import { BinaryLoader } from "@/components/LoadingStates";
import { formatDhakaDate, monthDayCount, monthEnd, monthMondayOffset, monthTitle, shiftMonth, todayInDhaka } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Status = "present" | "absent" | "late" | "excused";
type Summary = { total_days: number; present: number; late: number; absent: number; excused: number };
type AttendanceDay = { attendance_date: string; status: Status };

const palette: Record<Status, { label: string; classes: string }> = {
  present: { label: "Present", classes: "bg-emerald-500 text-white shadow-md shadow-emerald-500/30 font-black border border-emerald-400" },
  absent: { label: "Absent", classes: "bg-red-500 text-white shadow-md shadow-red-500/30 font-black border border-red-400" },
  late: { label: "Late", classes: "bg-amber-400 text-amber-950 shadow-md shadow-amber-400/30 font-black border border-amber-300" },
  excused: { label: "Excused", classes: "bg-blue-500 text-white shadow-md shadow-blue-500/30 font-black border border-blue-400" },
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
        total_days: all.total_days + Number(row.total_days ?? 0), 
        present: all.present + Number(row.present ?? 0),
        late: all.late + Number(row.late ?? 0), 
        absent: all.absent + Number(row.absent ?? 0), 
        excused: all.excused + Number(row.excused ?? 0),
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

  if (authLoading) return <BinaryLoader/>;
  if (portalLoading) return <main className="student-theme mx-auto max-w-5xl space-y-4 px-4 py-5"><Skeleton className="h-20 rounded-2xl"/><div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{[0,1,2,3,4].map(index => <Skeleton key={index} className="h-24 rounded-2xl"/>)}</div><Skeleton className="h-80 rounded-2xl"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  if (!studentId) return <section className="m-4 rounded-3xl border border-red-200 bg-red-50 p-6 text-sm font-medium text-red-800 shadow-sm">{portalError || "Student profile not found. Please contact Binary Academy."}</section>;

  return (
    <main className="min-h-screen bg-slate-50/50 px-4 py-8 md:px-8 md:py-10 pb-24">
      <section className="mx-auto max-w-5xl space-y-8">
        
        {/* Aesthetic Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-blue-600">
              <CalendarDays size={16} /> Student Portal
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl text-slate-900">
              My Attendance 
              <span className="ml-3 text-lg font-bold text-slate-400 uppercase tracking-widest bg-slate-200/50 px-3 py-1 rounded-full">আমার উপস্থিতি</span>
            </h1>
          </div>
          <p className="text-xs font-bold text-slate-400 bg-white border border-slate-200 px-3 py-1.5 rounded-full shadow-sm">
            Read-only Record
          </p>
        </header>

        {portalError && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 shadow-sm flex items-center gap-2"><AlertTriangle size={18}/>{portalError}</div>}
        
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 shadow-sm">
            <span className="flex items-center gap-2"><AlertTriangle size={18}/> {error}</span>
            <button onClick={() => setReload(value => value + 1)} className="rounded-xl bg-white px-4 py-2 font-bold text-red-600 shadow-sm border border-red-100 hover:bg-red-50 transition-colors">Retry</button>
          </div>
        )}

        {loading ? (
          <div className="space-y-4" role="status" aria-live="polite"><span className="sr-only">Loading</span><div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{[0,1,2,3,4].map(index => <Skeleton key={index} className="h-24 rounded-2xl"/>)}</div><Skeleton className="h-96 rounded-[2rem]"/></div>
        ) : (
          <>
            {/* Premium Metrics Section */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-4">
              
              <article className="col-span-2 flex flex-col justify-between rounded-[2rem] bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-white shadow-[0_10px_30px_rgba(37,99,235,0.3)] border border-blue-500/50 sm:col-span-1 relative overflow-hidden">
                <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-[20px]" />
                <div className="relative z-10">
                  <p className="text-xs font-black uppercase tracking-widest text-blue-200">Total Rate</p>
                  <p className="mt-2 text-4xl sm:text-5xl font-black tracking-tight">{percentage.toFixed(0)}<span className="text-2xl text-blue-200">%</span></p>
                </div>
                <div className="relative z-10 mt-6 pt-4 border-t border-blue-500/50">
                  <p className="text-xs font-bold text-blue-100">{summary.present + summary.late} of {denominator} attended</p>
                </div>
              </article>

              <Metric label="Present" count={summary.present} tone="emerald" />
              <Metric label="Late" count={summary.late} tone="amber" />
              <Metric label="Absent" count={summary.absent} tone="red" />
              <Metric label="Excused" count={summary.excused} tone="blue" />
            </div>

            {/* Premium Calendar Floating Card */}
            <section className="rounded-[2.5rem] border border-slate-100 bg-white p-6 shadow-[0_8px_40px_rgb(0,0,0,0.04)] sm:p-8 relative overflow-hidden">
              
              {/* Header & Controls */}
              <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900">Monthly Calendar</h2>
                  <p className="text-sm font-bold text-slate-400 mt-1 uppercase tracking-widest">{monthTitle(month)}</p>
                </div>
                
                <div className="flex gap-2 p-1 rounded-2xl bg-slate-50 border border-slate-100">
                  <button aria-label="Previous month" onClick={() => setMonth(value => shiftMonth(value, -1))} className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 shadow-sm border border-slate-200 hover:bg-slate-50 hover:text-blue-600 transition-colors">
                    <ChevronLeft size={20} strokeWidth={3} />
                  </button>
                  <button aria-label="Next month" disabled={month >= todayMonth} onClick={() => setMonth(value => shiftMonth(value, 1))} className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 shadow-sm border border-slate-200 hover:bg-slate-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40 transition-colors">
                    <ChevronRight size={20} strokeWidth={3} />
                  </button>
                </div>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-2 sm:gap-3">
                {weekdays.map(day => (
                  <div key={day} className="py-2 text-center text-[10px] sm:text-xs font-black uppercase tracking-widest text-slate-400">
                    {day}
                  </div>
                ))}
                
                {dayCells.map((day, index) => { 
                  if (!day) return <div aria-hidden="true" key={`empty-${index}`} className="min-h-12" />; 
                  
                  const key = `${month}-${String(day).padStart(2, "0")}`; 
                  const status = days[key]; 
                  const color = status ? palette[status] : null; 
                  
                  return (
                    <div 
                      key={key} 
                      title={status ? `${formatDhakaDate(key)} · ${color?.label}` : formatDhakaDate(key)} 
                      className={`grid aspect-square min-h-[3rem] sm:min-h-[4rem] place-items-center rounded-2xl text-sm sm:text-base transition-transform duration-200 ${color ? `${color.classes} hover:scale-105 cursor-pointer` : "bg-slate-50 border border-slate-100 text-slate-400 font-bold hover:bg-slate-100 cursor-default"}`}
                    >
                      {day}
                    </div>
                  ); 
                })}
              </div>

              {/* Soft Legend */}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-2xl bg-slate-50 p-4 border border-slate-100">
                {Object.entries(palette).map(([status, style]) => (
                  <div key={status} className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <span className={`h-3.5 w-3.5 rounded-full ${style.classes.split(" ")[0]} shadow-sm`} />
                    {style.label}
                  </div>
                ))}
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
                  <span className="h-3.5 w-3.5 rounded-full bg-slate-200 border border-slate-300 shadow-inner" />
                  No record
                </div>
              </div>

              {loaded && !Object.keys(days).length && (
                <div className="mt-6 flex flex-col items-center justify-center rounded-2xl bg-slate-50 p-8 border border-slate-100 text-center">
                  <CalendarDays size={32} className="text-slate-300 mb-3" />
                  <p className="text-sm font-bold text-slate-500">No attendance records for {monthTitle(month)}.</p>
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}

function Metric({ label, count, tone }: { label: string; count: number; tone: "emerald" | "amber" | "red" | "blue" }) { 
  const styles = {
    emerald: "bg-emerald-500/10 border-emerald-500/20 text-emerald-700",
    amber: "bg-amber-400/10 border-amber-400/20 text-amber-700",
    red: "bg-red-500/10 border-red-500/20 text-red-700",
    blue: "bg-blue-500/10 border-blue-500/20 text-blue-700",
  };
  
  return (
    <article className={`flex flex-col justify-between rounded-[2rem] border backdrop-blur-md p-5 sm:p-6 shadow-sm transition-transform hover:-translate-y-1 duration-300 ${styles[tone]}`}>
      <p className="text-[10px] sm:text-xs font-black uppercase tracking-widest opacity-70">{label}</p>
      <p className="mt-2 text-3xl sm:text-4xl font-black">{count}</p>
    </article>
  ); 
}