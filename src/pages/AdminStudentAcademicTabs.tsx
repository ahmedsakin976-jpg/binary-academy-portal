import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, Skeleton } from "@/components/design-system";
import { ChartCard, HorizontalBars } from "@/components/charts";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type StudentsData = {
  admissions: { month: string; label: string; students: number }[];
  inquiry_funnel: { status: "new" | "contacted" | "admitted" | "closed"; count: number }[];
  batch_sizes: { batch: string; branch: string; course: string; students: number }[];
  status_counts: { active: number; dropped: number; enrolled: number; not_enrolled: number };
  course_mix: { course: string; students: number }[];
  branch_mix: { branch: string; students: number }[];
};
type AcademicsData = {
  attendance_weekly: { week_start: string; label: string; records: number; percent: number | null }[];
  attendance_weekday: { dow: number; day: string; records: number; absent: number; absent_pct: number | null }[];
  quiz_participation: { quiz: string; batch: string; closed_on: string; eligible: number; taken: number; avg_percent: number | null }[];
};
type IndexRow = { band: string | null };

const palette = ["var(--accent-700)", "#4c91a8", "#8a7bb8", "#d4a451", "#658c72", "#cf8e6d"];
const fmt = (n: number) => Number(n || 0).toLocaleString();

export function AdminStudentAcademicTabs({ active, branch, refreshToken = 0 }: { active: "students" | "academics" | null; branch: Branch | null; refreshToken?: number }) {
  const [reduceMotion, setReduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const [students, setStudents] = useState<StudentsData | null>(null);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState(false);
  const [academics, setAcademics] = useState<AcademicsData | null>(null);
  const [academicsLoading, setAcademicsLoading] = useState(false);
  const [academicsError, setAcademicsError] = useState(false);
  const [indexRows, setIndexRows] = useState<IndexRow[] | null>(null);
  const [indexLoading, setIndexLoading] = useState(false);
  const [indexError, setIndexError] = useState(false);
  const indexStarted = useRef(false);
  const studentsRequest = useRef(0);
  const academicsRequest = useRef(0);
  const indexRequest = useRef(0);

  const loadStudents = useCallback(async () => {
    const request = ++studentsRequest.current;
    setStudentsLoading(true); setStudentsError(false);
    try { const { data, error } = await supabase.rpc("admin_dash_students", { p_branch: branch }); if (error) throw error; if (request === studentsRequest.current) setStudents(data as StudentsData); }
    catch { if (request === studentsRequest.current) setStudentsError(true); } finally { if (request === studentsRequest.current) setStudentsLoading(false); }
  }, [branch]);
  const loadAcademics = useCallback(async () => {
    const request = ++academicsRequest.current;
    setAcademicsLoading(true); setAcademicsError(false);
    try { const { data, error } = await supabase.rpc("admin_dash_academics", { p_branch: branch }); if (error) throw error; if (request === academicsRequest.current) setAcademics(data as AcademicsData); }
    catch { if (request === academicsRequest.current) setAcademicsError(true); } finally { if (request === academicsRequest.current) setAcademicsLoading(false); }
  }, [branch]);
  const loadIndex = useCallback(async () => {
    const request = ++indexRequest.current;
    setIndexLoading(true); setIndexError(false); indexStarted.current = true;
    try { const { data, error } = await supabase.rpc("staff_index_overview", { p_batch_id: null }); if (error) throw error; if (request === indexRequest.current) setIndexRows((data ?? []) as IndexRow[]); }
    catch { if (request === indexRequest.current) setIndexError(true); } finally { if (request === indexRequest.current) setIndexLoading(false); }
  }, []);

  useEffect(() => { if (active === "students") void loadStudents(); }, [active, loadStudents, refreshToken]);
  useEffect(() => { if (active === "academics") { void loadAcademics(); if (refreshToken > 0 || !indexStarted.current) void loadIndex(); } }, [active, loadAcademics, loadIndex, refreshToken]);

  if (!active) return null;
  const retry = (fn: () => Promise<void>) => <Button variant="ghost" onClick={() => void fn()}><RefreshCw size={14} className="mr-1"/>Retry</Button>;
  if (active === "students") {
    if (studentsLoading) return <LoadingGrid />;
    if (studentsError || !students) return <LoadError onRetry={loadStudents} />;
    const admissions = students.admissions;
    const thisMonth = admissions.at(-1)?.students ?? 0;
    const lastMonth = admissions.at(-2)?.students ?? 0;
    const funnel = ["new", "contacted", "admitted", "closed"].map(status => ({ status, count: students.inquiry_funnel.find(x => x.status === status)?.count ?? 0 }));
    const total = funnel.reduce((sum, row) => sum + row.count, 0);
    const admitted = funnel.find(row => row.status === "admitted")?.count ?? 0;
    const percent = total ? Math.round(admitted / total * 100) : 0;
    const batches = [...students.batch_sizes].sort((a, b) => b.students - a.students);
    const courses = students.course_mix.map((row, i) => ({ name: row.course, value: row.students, color: palette[i % palette.length] }));
    return <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Admissions" headline={`${fmt(thisMonth)} new students this month, ${fmt(lastMonth)} last month`}>
          <div role="img" aria-label="Admissions" className="mt-4 h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={admissions}><CartesianGrid vertical={false} stroke="var(--border)"/><XAxis dataKey="label" tick={{fontSize:11}}/><YAxis allowDecimals={false} tick={{fontSize:11}}/><Tooltip/><Bar isAnimationActive={!reduceMotion} dataKey="students" name="Students" fill="var(--accent-600)" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>
        </ChartCard>
        <ChartCard title="Inquiry funnel" headline={`${fmt(admitted)} of ${fmt(total)} applications admitted (${percent}%)`}>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Last 90 days</p><div className="mt-4 space-y-3">{funnel.map((row, i) => <div key={row.status}><div className="mb-1 flex justify-between text-sm capitalize"><span>{row.status}</span><strong className="tabular-nums">{fmt(row.count)}</strong></div><div className="h-3 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full" style={{width: `${total ? row.count / Math.max(...funnel.map(x => x.count), 1) * 100 : 0}%`, background: palette[i]}}/></div></div>)}</div>
        </ChartCard>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Batch sizes"><div className="mt-4 space-y-3">{batches.length ? batches.map((row, i) => <div key={`${row.batch}-${row.branch}`} className="rounded-xl border border-[var(--border)] p-3"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{row.batch}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{row.branch}</p></div><span className="font-semibold tabular-nums">{fmt(row.students)}</span></div><span className="mt-2 inline-flex rounded-full bg-[var(--accent-50)] px-2 py-1 text-[11px] text-[var(--accent-700)]">{row.course}</span><div className="mt-2 h-2 rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full" style={{width:`${row.students / Math.max(batches[0]?.students ?? 1, 1) * 100}%`, background:palette[i%palette.length]}}/></div></div>) : <p className="text-sm text-[var(--text-muted)]">No batches to show.</p>}</div></ChartCard>
        <Card className="p-4"><h2 className="text-sm font-medium uppercase tracking-wider text-[var(--text-secondary)]">Student status</h2><div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">{[["Active",students.status_counts.active],["Not enrolled",students.status_counts.not_enrolled],["Dropped",students.status_counts.dropped]].map(([label,value])=><div key={String(label)} className="rounded-xl bg-[var(--surface-subtle)] p-4"><p className="text-xs text-[var(--text-muted)]">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{fmt(Number(value))}</p></div>)}</div><p className="mt-4 text-xs text-[var(--text-muted)]">Retention over time is not tracked yet</p></Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Course mix"><div role="img" aria-label="Course mix" className="mt-4 h-60"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie isAnimationActive={!reduceMotion} data={courses} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" label={({name,value})=>`${name}: ${value}`}><>{courses.map(item=><Cell key={item.name} fill={item.color}/>)}</></Pie><Tooltip/></PieChart></ResponsiveContainer></div><div className="flex flex-wrap gap-x-4 gap-y-2">{courses.map(item=><span key={item.name} className="text-xs"><i className="mr-1 inline-block h-2 w-2 rounded-full" style={{background:item.color}}/>{item.name} <b>{fmt(item.value)}</b></span>)}</div></ChartCard>
        <ChartCard title="Branch mix"><div className="mt-3"><HorizontalBars data={students.branch_mix.map(row=>({label:row.branch,value:row.students}))} height={220} ariaLabel="Branch mix"/></div><div className="mt-2 flex flex-wrap gap-3">{students.branch_mix.map(row=><span key={row.branch} className="text-xs">{row.branch}: <b>{fmt(row.students)}</b></span>)}</div></ChartCard>
      </div>
    </div>;
  }

  if (academicsLoading) return <LoadingGrid />;
  if (academicsError || !academics) return <LoadError onRetry={loadAcademics} />;
  const weekly = academics.attendance_weekly.map(row => ({...row, plot: row.percent}));
  const validWeeks = weekly.filter(row => row.percent != null);
  const latest = validWeeks.at(-1); const previous = validWeeks.at(-2);
  const attendanceHeadline = !latest ? "No attendance recorded yet" : previous && latest.percent! > previous.percent! ? `Attendance rose to ${latest.percent}% this week` : previous && latest.percent! < previous.percent! ? `Attendance fell to ${latest.percent}% this week` : `Attendance is ${latest.percent}% this week`;
  const weekdays = Array.from({length:7},(_,i)=>academics.attendance_weekday.find(row=>row.dow===i+1) ?? {dow:i+1,day:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i],records:0,absent:0,absent_pct:null});
  const peak = weekdays.filter(x=>x.records>=5).sort((a,b)=>(b.absent_pct??0)-(a.absent_pct??0))[0];
  const quizLatest = academics.quiz_participation.at(-1);
  const countByBand = {strong:0,on_track:0,needs_attention:0,none:0};
  (indexRows ?? []).forEach(row=>{if(row.band==="strong")countByBand.strong++;else if(row.band==="on_track")countByBand.on_track++;else if(row.band==="needs_attention")countByBand.needs_attention++;else countByBand.none++;});
  const indexTotal = Object.values(countByBand).reduce((a,b)=>a+b,0);
  return <div className="space-y-6">
    <ChartCard title="Attendance, weekly" headline={attendanceHeadline}><div role="img" aria-label={attendanceHeadline} className="mt-4 h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={weekly}><CartesianGrid vertical={false} stroke="var(--border)"/><XAxis dataKey="label" tick={{fontSize:11}}/><YAxis domain={[0,100]} ticks={[0,25,50,75,100]} unit="%" tick={{fontSize:11}}/><Tooltip formatter={(value, _name, p)=>[`${value ?? "No data"}% · ${fmt((p.payload as {records:number}).records)} records`, "Attendance"]}/><ReferenceLine y={75} stroke="#718096" strokeDasharray="5 5" label={{value:"Target",position:"insideTopRight",fontSize:11}}/><Line isAnimationActive={!reduceMotion} type="monotone" dataKey="plot" name="Attendance" stroke="var(--accent-700)" strokeWidth={3} connectNulls={false} dot={{r:4,fill:"var(--accent-700)"}}/></LineChart></ResponsiveContainer></div><p className="mt-2 text-xs text-[var(--text-muted)]">Latest week: {fmt(latest?.records ?? 0)} records · {latest?.percent ?? 0}%</p></ChartCard>
    <ChartCard title="When students are absent" headline={peak ? `Highest absence: ${peak.day} (${peak.absent_pct}% · ${fmt(peak.absent)} of ${fmt(peak.records)} records)` : "Not enough records to highlight a day"}><p className="mt-1 text-xs text-[var(--text-muted)]">Last 60 days</p><div className="mt-4 grid grid-cols-7 gap-1 sm:gap-2">{weekdays.map(day=>{const intensity=day.absent_pct==null?0:Math.min(day.absent_pct/100,1);return <div key={day.dow} title={`${day.day}: ${day.absent_pct==null?"No classes":`${day.absent_pct}% · ${day.absent} of ${day.records} absent`}`} className="flex min-h-24 flex-col items-center justify-center rounded-xl border border-[var(--border)] p-1 text-center sm:min-h-28 sm:p-2" style={{background:day.records?`rgba(33, 129, 145, ${0.08+intensity*0.55})`:"var(--surface-subtle)"}}><span className="text-[10px] font-medium sm:text-xs">{day.day}</span><strong className="mt-2 text-xs tabular-nums sm:text-sm">{day.records?`${day.absent_pct}%`:"No classes"}</strong><span className="mt-1 text-[9px] text-[var(--text-secondary)] sm:text-[10px]">{day.records?`${day.absent}/${day.records}`:""}</span></div>})}</div></ChartCard>
    <ChartCard title="Quiz participation" headline={quizLatest?`${quizLatest.taken} of ${quizLatest.eligible} took the latest quiz${quizLatest.avg_percent==null?"":` · average ${quizLatest.avg_percent}%`}`:"No closed quizzes to show"}><div className="mt-4 space-y-4">{academics.quiz_participation.map((quiz,i)=><div key={`${quiz.quiz}-${quiz.closed_on}`}><div className="mb-1 flex items-start justify-between gap-2 text-xs"><div className="min-w-0"><p className="truncate font-medium">{quiz.quiz}</p><p className="text-[var(--text-muted)]">{quiz.batch} · {quiz.taken} of {quiz.eligible} took it</p></div><strong className="shrink-0">{quiz.avg_percent==null?"—":`${quiz.avg_percent}%`}</strong></div><div className="h-2.5 rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full" style={{width:`${quiz.eligible?Math.min(100,quiz.taken/quiz.eligible*100):0}%`,background:palette[i%palette.length]}}/></div></div>)}</div></ChartCard>
    <ChartCard title="Student Index snapshot" action={<Link to="/admin/student-index" className="min-h-10 inline-flex items-center text-sm font-medium text-[var(--accent-700)]">View student index →</Link>}>
      {indexLoading?<div className="mt-4 space-y-3"><Skeleton className="h-8 w-full"/><Skeleton className="h-4 w-2/3"/></div>:indexError?<div className="mt-3 flex items-center justify-between rounded-lg bg-[var(--surface-subtle)] px-3 py-2 text-xs"><span className="text-[var(--text-muted)]">Could not load</span>{retry(loadIndex)}</div>:<><div className="mt-4 flex h-9 overflow-hidden rounded-full" aria-label={`${fmt(indexTotal)} students in index snapshot`}>{[["Strong",countByBand.strong,"#368a72"],["On track",countByBand.on_track,"#4388a0"],["Needs attention",countByBand.needs_attention,"#b18444"],["Not enough data",countByBand.none,"#a8b2bc"]].map(([label,value,color])=><div key={String(label)} title={`${label}: ${fmt(Number(value))}`} style={{width:`${indexTotal?Number(value)/indexTotal*100:25}%`,background:String(color)}} className="flex min-w-0 items-center justify-center text-[10px] font-semibold text-white">{Number(value)>0?fmt(Number(value)):""}</div>)}</div><div className="mt-3 flex flex-wrap gap-3">{[["Strong",countByBand.strong],["On track",countByBand.on_track],["Needs attention",countByBand.needs_attention],["Not enough data",countByBand.none]].map(([label,value])=><span key={String(label)} className="text-xs">{label}: <b>{fmt(Number(value))}</b></span>)}</div></>}
    </ChartCard>
  </div>;
}

function LoadingGrid(){return <div className="grid gap-6 lg:grid-cols-2">{[0,1,2,3].map(n=><Skeleton key={n} className="h-64 rounded-xl"/>)}</div>}
function LoadError({onRetry}:{onRetry:()=>void}){return <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={18}/>Could not load dashboard data.</span><Button variant="ghost" onClick={()=>void onRetry()}>Retry</Button></div>}
