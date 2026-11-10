import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, UserRound } from "lucide-react";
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
const attendanceColors: Record<AttendanceStatus, string> = { present: "bg-emerald-500", absent: "bg-red-500", late: "bg-amber-400", excused: "bg-blue-500" };
const date = (value: string | null) => value ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value)) : "—";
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
    if (summaryResult.error || dayResult.error) { setAttendanceError("Could not load attendance. Please try again."); setAttendanceLoading(false); return; }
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

  if (authLoading || loading) return <main className="mx-auto max-w-[1120px] space-y-4 px-4 py-5"><Skeleton className="h-24 w-full"/><Skeleton className="h-64 w-full"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;
  const activeEnrollments = enrollments.filter(row => row.status === "active");
  return <main className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
    <Link to="/admin/students" className="inline-flex min-h-11 items-center text-[14px] font-medium text-[var(--accent-700)]">← Students</Link>
    {error && <div role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{error}<Button variant="ghost" onClick={() => void load()}>Retry</Button></div>}
    {!student ? <EmptyState title="Student not found" help="This student may have been removed."/> : <>
      <Card className="flex flex-wrap items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)]"><UserRound size={24}/></span><div className="min-w-0"><h1 className="break-words text-[20px] font-semibold text-[var(--text-primary)]">{student.full_name}</h1><div className="mt-1 flex flex-wrap items-center gap-2"><code className="rounded-md bg-[var(--surface-subtle)] px-2 py-1 font-mono text-xs text-[var(--text-secondary)]">{student.student_code || "—"}</code><Badge tone={student.status === "dropped" ? "warning" : activeEnrollments.length ? "success" : "neutral"}>{student.status === "dropped" ? "Dropped" : activeEnrollments.length ? "Enrolled" : "Not enrolled"}</Badge></div></div></div><Button variant="secondary" onClick={() => window.location.assign(`/admin/students?student=${encodeURIComponent(student.id)}`)}>Edit</Button></Card>
      <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden"><Tabs value={tab} onChange={changeTab} items={tabs}/></div>
      {tab === "performance" && <StudentPerformanceTab studentId={student.id} audience="staff" />}
            {tab === "notes" && <StudentNotesTab studentId={student.id} audience="staff" />}
            {tab === "goals" && <StudentGoalsTab studentId={student.id} audience="staff" />}
      {tab === "report" && <StaffProgressReport studentId={student.id} studentName={student.full_name} studentCode={student.student_code} guardianPhone={student.guardian_phone} />}
      {tab === "overview" && <div className="grid gap-4 lg:grid-cols-2"><Card title="Details"><dl className="space-y-3">{[["Student phone",student.phone],["Guardian",student.guardian_name],["Guardian phone",student.guardian_phone],["School / college",student.school],["SSC year",student.ssc_year],["Branch",student.branch ? branchNames[student.branch] : null],["Address",student.address],["Registered",date(student.created_at)]].map(([label,value])=><div key={label} className="flex justify-between gap-4 border-b border-[var(--border)] pb-2 text-sm"><dt className="text-[var(--text-muted)]">{label}</dt><dd className="break-words text-right text-[var(--text-primary)]">{value || "—"}</dd></div>)}</dl></Card><Card title="Enrollment">{activeEnrollments.length ? <div className="space-y-3">{activeEnrollments.map(row=><article key={row.id} className="rounded-xl border border-[var(--border)] p-4"><div className="flex justify-between gap-3"><p className="font-medium">{row.batch?.name ?? "Batch"} · {row.batch?.branch ? branchNames[row.batch.branch] : "—"}</p><Badge tone="success">Active</Badge></div><p className="mt-2 text-sm text-[var(--text-secondary)]">{row.batch?.class_time || "—"}</p><p className="mt-2 text-sm">{row.course?.name ?? "Course"} · ৳ {Number(row.total_fee).toLocaleString("en-US")}</p><p className="mt-2 text-xs text-[var(--text-muted)]">Enrolled on {date(row.enrolled_on)}</p></article>)}</div> : <EmptyState title="Not enrolled in a batch" action={<Button onClick={() => changeTab("enrollment")}>Enroll</Button>}/>}</Card></div>}
      {tab === "enrollment" && <Card><StudentEnrollments studentId={student.id} studentBranch={student.branch}/></Card>}
      {tab === "attendance" && <div className="space-y-4">{attendanceError && <div role="alert" className="flex items-center justify-between rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{attendanceError}<Button variant="ghost" onClick={() => void loadAttendance()}>Retry</Button></div>}{attendanceLoading ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[0,1,2,3,4].map(n=><Skeleton key={n} className="h-24"/>)}</div> : <><div className="grid grid-cols-2 gap-3 sm:grid-cols-5"><Stat label="Attendance" value={`${attendancePercent.toFixed(1)}%`} danger={attendancePercent < 75}/><Stat label="Present" value={summary.present}/><Stat label="Absent" value={summary.absent}/><Stat label="Late" value={summary.late}/><Stat label="Excused" value={summary.excused}/></div><Card title="Monthly calendar" action={<div className="flex gap-1"><Button variant="ghost" aria-label="Previous month" onClick={() => setMonth(value => shiftMonth(value,-1))}><ChevronLeft size={20}/></Button><Button variant="ghost" aria-label="Next month" disabled={month >= todayInDhaka().slice(0,7)} onClick={() => setMonth(value => shiftMonth(value,1))}><ChevronRight size={20}/></Button></div>}><p className="mb-3 text-sm text-[var(--text-secondary)]">{monthTitle(month)}</p><div className="grid grid-cols-7 gap-1.5">{weekdays.map(day=><div key={day} className="py-2 text-center text-xs text-[var(--text-muted)]">{day}</div>)}{cells.map((day,index)=>{if(!day)return <span key={`blank-${index}`} className="min-h-10"/>;const key=`${month}-${String(day).padStart(2,"0")}`;const status=days[key];return <div key={key} title={status ? `${formatDhakaDate(key)} · ${status}` : formatDhakaDate(key)} className="relative grid aspect-square min-h-10 place-items-center rounded-lg bg-[var(--surface-subtle)] text-sm text-[var(--text-primary)]">{day}{status && <span aria-label={status} className={`absolute bottom-1 h-1.5 w-1.5 rounded-full ${attendanceColors[status]}`}/>}</div>})}</div><div className="mt-4 flex flex-wrap gap-4">{Object.entries(attendanceColors).map(([status,color])=><span key={status} className="inline-flex items-center gap-2 text-xs capitalize text-[var(--text-secondary)]"><i className={`h-2.5 w-2.5 rounded-full ${color}`}/>{status}</span>)}</div>{!Object.keys(days).length && <p className="mt-3 text-sm text-[var(--text-muted)]">No attendance records for this month.</p>}</Card></>}</div>}
      {tab === "fees" && <div className="space-y-4">{paymentsError && <div role="alert" className="flex items-center justify-between rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{paymentsError}<Button variant="ghost" onClick={() => void loadPayments()}>Retry</Button></div>}{paymentsLoading ? <div className="space-y-3"><Skeleton className="h-40"/><Skeleton className="h-40"/></div> : !enrollments.length ? <EmptyState title="No enrollments" help="Fee details will appear after enrollment."/> : <><Card title="Fees and payments"><StudentEnrollments studentId={student.id} studentBranch={student.branch}/></Card>{payments.filter(payment=>payment.status === "pending" && payment.method !== "cash").length > 0 && <Card title="Pending bKash / Nagad payments"><div className="space-y-3">{payments.filter(payment=>payment.status === "pending" && payment.method !== "cash").map(payment=><article key={payment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3"><div><p className="font-medium">৳{Number(payment.amount).toLocaleString("en-US")} · {payment.method === "bkash" ? "bKash" : "Nagad"}</p><p className="text-sm text-[var(--text-secondary)]">{payment.trx_id || "—"} · {date(payment.submitted_at)}</p></div><div className="flex gap-2"><Button variant="secondary" disabled={reviewing} onClick={() => void reviewPayment(payment,"approved")}>Approve</Button><Button variant="danger" disabled={reviewing} onClick={() => {setRejecting(payment);setReason("");}}>Reject</Button></div></article>)}</div></Card>}</>}</div>}
      {tab === "login" && <Card title="Login">{loginError && <p role="alert" className="mb-3 text-sm text-[var(--status-danger-text)]">{loginError}</p>}{loginLoading ? <Skeleton className="h-12 w-full"/> : <div className="flex flex-wrap items-center justify-between gap-3"><Badge tone={!login?.has_login ? "warning" : login.must_change ? "warning" : "success"}>{!login?.has_login ? "No login" : login.must_change ? "Login created - password not changed yet" : "Active"}</Badge>{login?.has_login ? <Button variant="secondary" onClick={() => setLoginAction("reset")}>Reset password to phone number</Button> : <Button variant="secondary" onClick={() => setLoginAction("create")}>Create login</Button>}</div>}</Card>}
    </>}
    <ConfirmDialog open={!!loginAction} onOpenChange={open=>{if(!open)setLoginAction(null);}} title={loginAction === "reset" ? "Reset student password?" : "Create student login?"} description={loginAction === "reset" ? "This resets the login password to the student's phone number." : "Create this student's portal login using their phone number."} onConfirm={() => void runLoginAction()} loading={loginBusy}/>
    {loginResult && <Modal open onOpenChange={open=>{if(!open)setLoginResult(null);}} title="Login ready" description="Share these login details with the student." footer={<Button onClick={()=>setLoginResult(null)}>Done</Button>}><div className="space-y-3"><p>Phone: <strong>{loginResult.phone}</strong></p><p>First password: same as the phone number</p></div></Modal>}
    {rejecting && <Modal open onOpenChange={open=>{if(!open)setRejecting(null);}} title="Reject payment" description="Add a reason for rejecting this payment." footer={<><Button variant="secondary" onClick={()=>setRejecting(null)}>Cancel</Button><Button variant="danger" loading={reviewing} disabled={!reason.trim() || reviewing} onClick={()=>void reviewPayment(rejecting,"rejected",reason.trim())}>Confirm rejection</Button></>}><Input label="Rejection reason" value={reason} onChange={event=>setReason(event.target.value)}/></Modal>}
  </main>;
}
function Stat({label,value,danger=false}:{label:string;value:string|number;danger?:boolean}) { return <Card className={danger ? "border-[var(--status-danger-text)] bg-[var(--status-danger-bg)]" : ""}><p className="text-xs text-[var(--text-secondary)]">{label}</p><p className={`mt-2 text-2xl font-semibold ${danger ? "text-[var(--status-danger-text)]" : "text-[var(--text-primary)]"}`}>{value}</p></Card>; }
