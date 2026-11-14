import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, UserRound, ArrowLeft, Pencil, ShieldAlert, GraduationCap, MapPin, Phone, Building, Calendar as CalendarIcon, CheckCircle2, XCircle } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import StudentEnrollments from "@/components/StudentEnrollments";
import { StudentGoalsTab, StudentNotesTab, StudentPerformanceTab } from "@/components/insights/StudentInsights";
import { StaffProgressReport } from "@/components/insights/ProgressReport";
import { Badge, Button, Card, ConfirmDialog, EmptyState, Input, Modal, Skeleton, Tabs } from "@/components/design-system";
import { ADMIN_FUNCTION } from "@/lib/adminFunction";
import { formatDhakaDate, monthDayCount, monthEnd, monthMondayOffset, monthTitle, shiftMonth, todayInDhaka } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type Student = { id: string; full_name: string; phone: string; student_code: string | null; guardian_name: string | null; guardian_phone: string | null; school: string | null; ssc_year: number | null; address: string | null; branch: Branch | null; status: "active" | "dropped"; created_at: string | null };
type Enrollment = { id: string; batch_id: string; course_id: string; total_fee: number; status: string; enrolled_on: string | null; batch: { name: string; branch: Branch | null; class_time: string | null } | null; course: { name: string } | null };
type AttendanceStatus = "present" | "absent" | "late" | "excused";
type AttendanceSummary = { total_days: number; present: number; late: number; absent: number; excused: number };
type Payment = { id: string; enrollment_id: string; amount: number; method: "cash" | "bkash" | "nagad"; status: "pending" | "approved" | "rejected"; trx_id: string | null; submitted_at: string; note: string | null };
type LoginStatus = { student_id: string; has_login: boolean; must_change: boolean };

const branchNames: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const attendanceColors: Record<AttendanceStatus, string> = { present: "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]", absent: "bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]", late: "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.5)]", excused: "bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]" };
const date = (value: string | null) => value ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "long", year: "numeric" }).format(new Date(value)) : "—";
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function AdminStudentDetail() {
  const { user, profile, loading: authLoading } = useAuth();
  const { id } = useParams();
  
  const [student, setStudent] = useState<Student | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  const [tab, setTab] = useState(window.location.hash.slice(1) || "overview");
  const [month, setMonth] = useState(todayInDhaka().slice(0, 7));
  const [summary, setSummary] = useState<AttendanceSummary>({ total_days: 0, present: 0, late: 0, absent: 0, excused: 0 });
  const [days, setDays] = useState<Record<string, AttendanceStatus>>({});
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsError, setPaymentsError] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [rejecting, setRejecting] = useState<Payment | null>(null);
  const [reason, setReason] = useState("");
  
  const [login, setLogin] = useState<LoginStatus | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginAction, setLoginAction] = useState<"create" | "reset" | null>(null);
  const [loginError, setLoginError] = useState("");
  const [loginResult, setLoginResult] = useState<{ phone: string } | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError("");
    const { data, error: studentError } = await supabase.from("students").select("id, full_name, phone, student_code, guardian_name, guardian_phone, school, ssc_year, address, branch, status, created_at").eq("id", id).maybeSingle();
    if (studentError) { setError("Could not load this student."); setLoading(false); return; }
    if (!data) { setStudent(null); setEnrollments([]); setLoading(false); return; }
    
    setStudent(data as Student);
    const { data: rows, error: enrollError } = await supabase.from("enrollments").select("id, batch_id, course_id, total_fee, status, enrolled_on, batch:batches(name, branch, class_time), course:courses(name)").eq("student_id", id).order("enrolled_on", { ascending: false });
    if (enrollError) setError("Could not load enrollment details."); else setEnrollments((rows ?? []) as unknown as Enrollment[]);
    setLoading(false);
  }, [id]);

  const loadAttendance = useCallback(async () => {
    if (!id) return; setAttendanceLoading(true); setAttendanceError("");
    const [summaryResult, dayResult] = await Promise.all([
      supabase.from("attendance_summary").select("total_days, present, late, absent, excused").eq("student_id", id),
      supabase.from("attendance").select("attendance_date, status").eq("student_id", id).gte("attendance_date", `${month}-01`).lte("attendance_date", monthEnd(`${month}-01`)).order("attendance_date"),
    ]);
    if (summaryResult.error || dayResult.error) { setAttendanceError("Could not load attendance."); setAttendanceLoading(false); return; }
    
    const total = (summaryResult.data ?? []).reduce((acc, row) => ({ total_days: acc.total_days + Number(row.total_days ?? 0), present: acc.present + Number(row.present ?? 0), late: acc.late + Number(row.late ?? 0), absent: acc.absent + Number(row.absent ?? 0), excused: acc.excused + Number(row.excused ?? 0) }), { total_days: 0, present: 0, late: 0, absent: 0, excused: 0 });
    setSummary(total); setDays(Object.fromEntries((dayResult.data ?? []).map(row => [row.attendance_date, row.status as AttendanceStatus]))); setAttendanceLoading(false);
  }, [id, month]);

  const loadPayments = useCallback(async () => {
    setPaymentsLoading(true); setPaymentsError("");
    const ids = enrollments.map(row => row.id);
    if (!ids.length) { setPayments([]); setPaymentsLoading(false); return; }
    const { data, error: paymentError } = await supabase.from("payments").select("id, enrollment_id, amount, method, status, trx_id, submitted_at, note").in("enrollment_id", ids).order("submitted_at", { ascending: false });
    if (paymentError) setPaymentsError("Could not load payment history."); else setPayments((data ?? []) as Payment[]);
    setPaymentsLoading(false);
  }, [enrollments]);

  const loadLogin = useCallback(async () => {
    if (!id) return; setLoginLoading(true); setLoginError("");
    const { data, error: queryError } = await supabase.rpc("admin_login_status");
    if (queryError) setLoginError("Could not load login status."); else setLogin(((data ?? []) as LoginStatus[]).find(row => row.student_id === id) ?? { student_id: id, has_login: false, must_change: false });
    setLoginLoading(false);
  }, [id]);

  useEffect(() => { if (profile?.role === "admin") void load(); }, [profile?.role, load]);
  useEffect(() => { const update = () => setTab(window.location.hash.slice(1) || "overview"); window.addEventListener("hashchange", update); return () => window.removeEventListener("hashchange", update); }, []);
  useEffect(() => { if (profile?.role === "admin" && tab === "attendance") void loadAttendance(); }, [profile?.role, tab, loadAttendance]);
  useEffect(() => { if (profile?.role === "admin" && tab === "fees") void loadPayments(); }, [profile?.role, tab, loadPayments]);
  useEffect(() => { if (profile?.role === "admin" && tab === "login") void loadLogin(); }, [profile?.role, tab, loadLogin]);

  const tabs = [{ value: "overview", label: "Overview" }, { value: "enrollment", label: "Enrollment" }, { value: "attendance", label: "Attendance" }, { value: "fees", label: "Fees" }, { value: "performance", label: "Performance" }, { value: "notes", label: "Notes" }, { value: "goals", label: "Goals" }, { value: "report", label: "Report" }, { value: "login", label: "Login" }];
  const changeTab = (value: string) => { window.location.hash = value; setTab(value as any); };
  
  const cells = useMemo(() => Array.from({ length: monthMondayOffset(month) + monthDayCount(month) }, (_, index) => index < monthMondayOffset(month) ? null : index - monthMondayOffset(month) + 1), [month]);
  const denominator = summary.total_days - summary.excused;
  const attendancePercent = denominator > 0 ? (summary.present + summary.late) / denominator * 100 : 0;

  const runLoginAction = async () => {
    if (!loginAction || !id) return; setLoginBusy(true); setLoginError("");
    const { data, error: actionError } = await supabase.functions.invoke(ADMIN_FUNCTION, { body: { action: loginAction, student_id: id } });
    if (actionError || data?.error) setLoginError(data?.error ?? actionError?.message ?? "Could not update student login."); else { setLoginResult(data); await loadLogin(); }
    setLoginAction(null); setLoginBusy(false);
  };

  const reviewPayment = async (payment: Payment, status: "approved" | "rejected", note?: string) => {
    if (!user) return; setReviewing(true); setPaymentsError("");
    const { error: updateError } = await supabase.from("payments").update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString(), ...(status === "rejected" ? { note } : {}) }).eq("id", payment.id);
    if (updateError) setPaymentsError("Could not update this payment. Please try again."); else { setRejecting(null); setReason(""); await loadPayments(); }
    setReviewing(false);
  };

  if (authLoading || loading) return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <Skeleton className="h-12 w-48 rounded-xl" />
      <Skeleton className="h-[200px] w-full rounded-[2.5rem]" />
      <Skeleton className="h-[400px] w-full rounded-[2.5rem]" />
    </main>
  );

  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const activeEnrollments = enrollments.filter(row => row.status === "active");

  return (
    <main className="mx-auto max-w-[1120px] space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50/50 dark:bg-slate-950 pb-24 transition-colors duration-300">
      
      {/* Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <Link to="/admin/students" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white dark:bg-white/5 px-6 text-sm font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors shadow-sm">
          <ArrowLeft size={18} strokeWidth={2.5}/> Directory
        </Link>
      </div>
      
      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-500/10 p-5 text-sm font-bold text-red-700 dark:text-red-400 shadow-sm animate-in fade-in zoom-in-95 duration-300">
          <ShieldAlert size={20} className="mt-0.5 shrink-0"/><span>{error}</span>
          <button onClick={() => void load()} className="ml-auto underline hover:opacity-80">Retry</button>
        </div>
      )}

      {!student ? (
        <EmptyState title="Student not found" help="This student may have been removed."/>
      ) : (
        <>
          {/* Profile Hero Card */}
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 dark:border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-indigo-500/5 flex flex-col md:flex-row items-center justify-between gap-6 animate-in slide-in-from-top-4 duration-500">
            <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-4 sm:gap-6 w-full">
              <div className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-[1.5rem] bg-slate-100 dark:bg-white/5 text-slate-400 dark:text-slate-500 flex items-center justify-center border-2 border-white dark:border-white/10 shadow-md">
                <UserRound size={40} strokeWidth={1.5}/>
              </div>
              <div className="flex-1 min-w-0 pt-1">
                <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">{student.full_name}</h1>
                <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="bg-slate-100 dark:bg-white/5 px-3 py-1.5 rounded-lg text-xs font-black tracking-widest uppercase font-mono text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/5">
                    {student.student_code || "NO-CODE"}
                  </span>
                  <span className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border ${student.status === "dropped" ? "bg-red-50 text-red-600 border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20" : activeEnrollments.length ? "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20" : "bg-slate-50 text-slate-500 border-slate-200 dark:bg-white/5 dark:text-slate-400 dark:border-white/10"}`}>
                    {student.status === "dropped" ? "Dropped" : activeEnrollments.length ? "Enrolled" : "Not enrolled"}
                  </span>
                </div>
              </div>
            </div>
            <Link to={`/admin/students/${student.id}/edit`} className="w-full sm:w-auto flex items-center justify-center gap-2 h-12 px-8 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-blue-600 dark:hover:bg-indigo-500 text-white text-sm font-bold transition-all shadow-md shrink-0 active:scale-95">
              <Pencil size={18} strokeWidth={2.5}/> Edit Profile
            </Link>
          </div>

          {/* Tab Navigation */}
          <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden -mx-4 px-4 sm:mx-0 sm:px-0">
            <Tabs value={tab} onChange={changeTab} items={tabs} />
          </div>

          {/* Dynamic Content Area (Animated) */}
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards">
            
            {tab === "performance" && <StudentPerformanceTab studentId={student.id} audience="staff" />}
            {tab === "notes" && <StudentNotesTab studentId={student.id} audience="staff" />}
            {tab === "goals" && <StudentGoalsTab studentId={student.id} audience="staff" />}
            {tab === "report" && <StaffProgressReport studentId={student.id} studentName={student.full_name} studentCode={student.student_code} guardianPhone={student.guardian_phone} />}
            
            {tab === "overview" && (
              <div className="grid gap-6 lg:grid-cols-2">
                
                {/* Identity Card */}
                <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-white/10">
                  <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-6 border-b border-slate-50 dark:border-white/5 pb-2">Student Details</h2>
                  <dl className="space-y-1">
                    {[
                      ["Phone", student.phone, Phone],
                      ["Guardian", student.guardian_name, UserRound],
                      ["Guardian Phone", student.guardian_phone, Phone],
                      ["School/College", student.school, Building],
                      ["SSC Year", student.ssc_year, GraduationCap],
                      ["Branch", student.branch ? branchNames[student.branch] : null, MapPin],
                      ["Address", student.address, MapPin],
                      ["Registered", date(student.created_at), CalendarIcon]
                    ].map(([label, value, Icon], idx) => (
                      <div key={label as string} className={`flex items-start justify-between gap-4 p-3 rounded-xl ${idx % 2 === 0 ? 'bg-slate-50/50 dark:bg-white/[0.02]' : ''}`}>
                        <dt className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-2">
                           <Icon size={14} className="opacity-70"/> {label as string}
                        </dt>
                        <dd className="text-sm font-black text-slate-900 dark:text-slate-200 text-right break-words">{value as string || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {/* Enrollment Card */}
                <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-white/10">
                  <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-6 border-b border-slate-50 dark:border-white/5 pb-2">Current Enrollments</h2>
                  {activeEnrollments.length ? (
                    <div className="space-y-4">
                      {activeEnrollments.map(row => (
                        <article key={row.id} className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 p-5 hover:border-blue-200 dark:hover:border-indigo-500/50 transition-colors">
                          <div className="flex justify-between items-start gap-3 mb-2">
                            <p className="font-black text-slate-900 dark:text-slate-100">{row.batch?.name ?? "Batch"} <span className="text-slate-400 mx-1">·</span> {row.batch?.branch ? branchNames[row.batch.branch] : "—"}</p>
                            <span className="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest">Active</span>
                          </div>
                          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-1.5"><CalendarIcon size={12}/> {row.batch?.class_time || "No time set"}</p>
                          <div className="flex items-center justify-between border-t border-slate-200 dark:border-white/10 pt-3">
                            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{row.course?.name ?? "Course"}</p>
                            <p className="text-sm font-black text-slate-900 dark:text-white">৳{Number(row.total_fee).toLocaleString("en-US")}</p>
                          </div>
                          <p className="mt-2 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Enrolled {date(row.enrolled_on)}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="py-12 flex flex-col items-center justify-center text-center">
                       <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-4">Not enrolled in any batches.</p>
                       <button onClick={() => changeTab("enrollment")} className="h-10 px-6 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-widest hover:bg-slate-200 dark:hover:bg-white/20 transition-colors">Enroll Student</button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "enrollment" && (
              <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 shadow-sm border border-slate-100 dark:border-white/10">
                <StudentEnrollments studentId={student.id} studentBranch={student.branch}/>
              </div>
            )}

            {tab === "attendance" && (
              <div className="space-y-6">
                {attendanceError && (
                  <div role="alert" className="flex items-center justify-between rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 p-4 text-sm font-bold text-red-700 dark:text-red-400 shadow-sm">
                    {attendanceError}
                    <button onClick={() => void loadAttendance()} className="underline hover:opacity-80">Retry</button>
                  </div>
                )}
                
                {attendanceLoading ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{[1,2,3,4,5].map(n => <Skeleton key={n} className="h-28 rounded-2xl"/>)}</div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                      <Stat label="Rate" value={`${attendancePercent.toFixed(1)}%`} danger={attendancePercent < 75} isPercent/>
                      <Stat label="Present" value={summary.present} color="emerald"/>
                      <Stat label="Absent" value={summary.absent} color="red"/>
                      <Stat label="Late" value={summary.late} color="amber"/>
                      <Stat label="Excused" value={summary.excused} color="blue"/>
                    </div>
                    
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 sm:p-10 shadow-sm border border-slate-100 dark:border-white/10">
                      
                      <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-4 border-b border-slate-50 dark:border-white/5 pb-6">
                        <div>
                          <h2 className="text-xl font-black text-slate-900 dark:text-white">{monthTitle(month)}</h2>
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mt-1">Monthly Calendar</p>
                        </div>
                        <div className="flex gap-2">
                          <button aria-label="Previous month" onClick={() => setMonth(v => shiftMonth(v,-1))} className="h-10 w-10 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"><ChevronLeft size={20} strokeWidth={2.5}/></button>
                          <button aria-label="Next month" disabled={month >= todayInDhaka().slice(0,7)} onClick={() => setMonth(v => shiftMonth(v,1))} className="h-10 w-10 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors disabled:opacity-50"><ChevronRight size={20} strokeWidth={2.5}/></button>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-7 gap-2 sm:gap-3">
                        {weekdays.map(day => <div key={day} className="py-2 text-center text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">{day}</div>)}
                        {cells.map((day, index) => {
                          if(!day) return <div key={`blank-${index}`} className="min-h-12 sm:min-h-16"/>;
                          const key = `${month}-${String(day).padStart(2,"0")}`;
                          const status = days[key];
                          return (
                            <div key={key} title={status ? `${formatDhakaDate(key)} · ${status}` : formatDhakaDate(key)} className="relative flex flex-col items-center justify-center aspect-square rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 hover:border-blue-200 dark:hover:border-indigo-500/50 transition-colors text-sm sm:text-base font-black text-slate-700 dark:text-slate-200">
                              {day}
                              {status && <span aria-label={status} className={`absolute bottom-2 sm:bottom-3 h-2 w-2 rounded-full ${attendanceColors[status]}`}/>}
                            </div>
                          )
                        })}
                      </div>
                      
                      <div className="mt-8 pt-6 border-t border-slate-50 dark:border-white/5 flex flex-wrap justify-center sm:justify-start gap-4 sm:gap-6">
                        {Object.entries(attendanceColors).map(([s, c]) => (
                          <span key={s} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
                            <i className={`h-2.5 w-2.5 rounded-full ${c}`}/> {s}
                          </span>
                        ))}
                      </div>
                      {!Object.keys(days).length && <p className="mt-6 text-center text-sm font-bold text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-white/5 p-4 rounded-xl">No attendance records for this month.</p>}
                    </div>
                  </>
                )}
              </div>
            )}

            {tab === "fees" && (
              <div className="space-y-6">
                {paymentsError && <div role="alert" className="p-4 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 font-bold text-sm rounded-2xl shadow-sm flex justify-between">{paymentsError}<button onClick={() => void loadPayments()} className="underline">Retry</button></div>}
                
                {paymentsLoading ? (
                  <div className="space-y-4"><Skeleton className="h-48 rounded-[2rem]"/><Skeleton className="h-48 rounded-[2rem]"/></div>
                ) : !enrollments.length ? (
                  <EmptyState title="No enrollments" help="Fee details will appear after the student is enrolled in a batch."/>
                ) : (
                  <>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 shadow-sm border border-slate-100 dark:border-white/10">
                      <StudentEnrollments studentId={student.id} studentBranch={student.branch}/>
                    </div>
                    
                    {payments.filter(p => p.status === "pending" && p.method !== "cash").length > 0 && (
                      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-white/10">
                        <h2 className="text-[10px] font-black uppercase tracking-widest text-amber-500 mb-6 flex items-center gap-2"><ShieldAlert size={14}/> Pending Digital Payments</h2>
                        <div className="space-y-4">
                          {payments.filter(p => p.status === "pending" && p.method !== "cash").map(payment => (
                            <article key={payment.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/50 dark:bg-amber-500/5 p-5">
                              <div>
                                <p className="text-xl font-black text-slate-900 dark:text-white tracking-tight">৳{Number(payment.amount).toLocaleString("en-US")} <span className="text-sm font-bold text-slate-400 mx-2">via</span> <span className="uppercase text-sm">{payment.method}</span></p>
                                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-1">TrxID: <span className="font-mono text-slate-700 dark:text-slate-300">{payment.trx_id || "—"}</span> <span className="mx-2">·</span> {date(payment.submitted_at)}</p>
                              </div>
                              <div className="flex gap-2 w-full sm:w-auto">
                                <button disabled={reviewing} onClick={() => void reviewPayment(payment,"approved")} className="flex-1 sm:flex-none h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-colors shadow-md disabled:opacity-50">Approve</button>
                                <button disabled={reviewing} onClick={() => { setRejecting(payment); setReason(""); }} className="flex-1 sm:flex-none h-10 px-6 bg-white dark:bg-white/10 border border-red-200 dark:border-white/10 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/20 rounded-xl text-xs font-black uppercase tracking-widest transition-colors disabled:opacity-50">Reject</button>
                              </div>
                            </article>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {tab === "login" && (
              <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 sm:p-10 shadow-sm border border-slate-100 dark:border-white/10 max-w-3xl mx-auto">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-8 border-b border-slate-50 dark:border-white/5 pb-2">Student Portal Access</h2>
                
                {loginError && <p role="alert" className="mb-6 p-4 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 font-bold text-sm rounded-xl border border-red-100 dark:border-red-500/20">{loginError}</p>}
                
                {loginLoading ? <Skeleton className="h-16 w-full rounded-2xl" /> : (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-6 bg-slate-50 dark:bg-white/5 p-6 rounded-2xl border border-slate-100 dark:border-white/10">
                    <div>
                       <span className={`inline-flex px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border mb-3 ${!login?.has_login ? "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300 dark:border-white/10" : login.must_change ? "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30" : "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30"}`}>
                         {!login?.has_login ? "No Portal Access" : login.must_change ? "Password Reset Required" : "Active"}
                       </span>
                       <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                         {!login?.has_login ? "This student cannot log in yet." : login.must_change ? "They must change their password on next login." : "They can log in normally."}
                       </p>
                    </div>
                    {login?.has_login ? (
                      <button onClick={() => setLoginAction("reset")} className="w-full sm:w-auto h-12 px-6 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-500/20 border border-amber-200 dark:border-amber-500/30 font-bold text-sm transition-colors shadow-sm shrink-0">Reset Password</button>
                    ) : (
                      <button onClick={() => setLoginAction("create")} className="w-full sm:w-auto h-12 px-6 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-blue-600 dark:hover:bg-indigo-500 text-white font-bold text-sm transition-colors shadow-md shrink-0">Create Login</button>
                    )}
                  </div>
                )}
              </div>
            )}

          </div>
        </>
      )}

      {/* Action Modals */}
      <ConfirmDialog 
        open={!!loginAction} 
        onOpenChange={open => { if (!open) setLoginAction(null); }} 
        title={loginAction === "reset" ? "Reset student password?" : "Create student login?"} 
        description={loginAction === "reset" ? "This resets the login password to the student's phone number." : "Create this student's portal login using their phone number."} 
        onConfirm={() => void runLoginAction()} 
        loading={loginBusy}
        confirmVariant={loginAction === "reset" ? "danger" : "primary"}
      />
      
      {loginResult && (
        <Modal open onOpenChange={open => { if (!open) setLoginResult(null); }} title="Login Ready!" description="Share these details securely with the student." footer={<Button onClick={() => setLoginResult(null)} className="rounded-xl h-12 px-8 bg-slate-900 dark:bg-indigo-600">Done</Button>}>
          <div className="bg-slate-50 dark:bg-white/5 p-6 rounded-2xl border border-slate-100 dark:border-white/10 space-y-4 text-center">
            <p className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">Phone Number (ID)</p>
            <p className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-wider">{loginResult.phone}</p>
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10">
               <p className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-1">Temporary Password</p>
               <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Same as the phone number</p>
            </div>
          </div>
        </Modal>
      )}

      {rejecting && (
        <Modal open onOpenChange={open => { if (!open) setRejecting(null); }} title="Reject Payment" description="Please provide a reason so the student knows how to correct it." footer={<><Button variant="secondary" onClick={() => setRejecting(null)} className="rounded-xl h-12 px-6">Cancel</Button><Button variant="danger" loading={reviewing} disabled={!reason.trim() || reviewing} onClick={() => void reviewPayment(rejecting,"rejected",reason.trim())} className="rounded-xl h-12 px-6">Confirm Rejection</Button></>}>
          <Input label="Rejection Reason" required value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Invalid TrxID, insufficient amount..." className="bg-white dark:bg-slate-900"/>
        </Modal>
      )}

    </main>
  );
}

// Internal Subcomponent for smooth Stats
function Stat({ label, value, danger = false, color, isPercent = false }: { label: string; value: string | number; danger?: boolean, color?: "emerald" | "amber" | "red" | "blue", isPercent?: boolean }) { 
  const colorStyles = {
    emerald: "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/20",
    amber: "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-500/20",
    red: "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border-red-100 dark:border-red-500/20",
    blue: "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-500/20",
    default: "bg-white dark:bg-slate-900 border-slate-100 dark:border-white/10"
  };
  
  const selectedStyle = danger ? colorStyles.red : color ? colorStyles[color] : colorStyles.default;
  const valStyle = danger ? "text-red-600 dark:text-red-400" : color ? "" : "text-slate-900 dark:text-white";

  return (
    <div className={`p-4 rounded-2xl border shadow-sm flex flex-col items-center justify-center text-center transition-colors ${selectedStyle}`}>
      <p className={`text-[10px] font-black uppercase tracking-widest ${color ? 'opacity-80' : 'text-slate-400 dark:text-slate-500'}`}>{label}</p>
      <p className={`mt-1 font-black ${isPercent ? 'text-3xl tracking-tighter' : 'text-2xl'} ${valStyle}`}>{value}</p>
    </div>
  ); 
}