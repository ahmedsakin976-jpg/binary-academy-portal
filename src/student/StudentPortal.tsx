import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Navigate, NavLink, Outlet } from "react-router-dom";
import { Award, Bell, BookOpen, CalendarCheck, CreditCard, FolderOpen, Home, LoaderCircle, LogOut, Video } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
export type StudentPortalEnrollment = { id: string; course_id: string; batch_id: string; status: string; enrolled_on: string | null; courseName: string; batchName: string; branch: Branch | null; classTime: string | null; payable: number; paid: number; due: number };
export type StudentPortalPayment = { id: string; enrollment_id: string; amount: number; method: "bkash" | "nagad" | "cash"; trx_id: string | null; status: "pending" | "approved" | "rejected"; submitted_at: string; reviewed_at: string | null; note: string | null };
export type StudentPortalData = { student: { id: string; full_name: string; phone: string; branch: Branch | null } | null; enrollments: StudentPortalEnrollment[]; payments: StudentPortalPayment[] };
type PortalContext = { data: StudentPortalData; reload: () => Promise<void>; loading: boolean; error: string };
const PortalDataContext = createContext<PortalContext | null>(null);

export function useStudentPortal() {
  const value = useContext(PortalDataContext);
  if (!value) throw new Error("useStudentPortal must be used inside StudentPortalLayout");
  return value;
}

export default function StudentPortalLayout() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const [data, setData] = useState<StudentPortalData>({ student: null, enrollments: [], payments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!user) return;
    setError("");
    const { data: studentRow, error: studentError } = await supabase.from("students").select("id, full_name, phone, branch").eq("user_id", user.id).single();
    if (studentError || !studentRow) {
      setError(studentError?.code === "PGRST116" ? "Student profile not found. Please contact Binary Academy." : "Could not load your student profile.");
      setLoading(false);
      return;
    }
    const { data: enrollmentData, error: enrollmentError } = await supabase.from("enrollments").select("id, course_id, batch_id, status, enrolled_on").eq("student_id", studentRow.id).order("enrolled_on", { ascending: false });
    if (enrollmentError) { setError("Could not load your enrollments."); setLoading(false); return; }
    const enrollmentRows = enrollmentData ?? [];
    let portalEnrollments: StudentPortalEnrollment[] = [];
    let portalPayments: StudentPortalPayment[] = [];
    if (enrollmentRows.length) {
      const enrollmentIds = enrollmentRows.map(row => row.id);
      const courseIds = [...new Set(enrollmentRows.map(row => row.course_id))];
      const batchIds = [...new Set(enrollmentRows.map(row => row.batch_id))];
      const [courseResult, batchResult, balanceResult, paymentResult] = await Promise.all([
        supabase.from("courses").select("id, name").in("id", courseIds),
        supabase.from("batches").select("id, name, branch, class_time").in("id", batchIds),
        supabase.from("enrollment_balances").select("enrollment_id, payable, paid, due").in("enrollment_id", enrollmentIds),
        supabase.from("payments").select("id, enrollment_id, amount, method, trx_id, status, submitted_at, reviewed_at, note").in("enrollment_id", enrollmentIds).order("submitted_at", { ascending: false }),
      ]);
      if (courseResult.error || batchResult.error || balanceResult.error || paymentResult.error) { setError("Could not load enrollment or fee details."); setLoading(false); return; }
      const courses = courseResult.data ?? [];
      const batches = batchResult.data ?? [];
      const balances = balanceResult.data ?? [];
      portalEnrollments = enrollmentRows.map(row => {
        const batch = batches.find(item => item.id === row.batch_id);
        const balance = balances.find(item => item.enrollment_id === row.id);
        return { id: row.id, course_id: row.course_id, batch_id: row.batch_id, status: row.status, enrolled_on: row.enrolled_on, courseName: courses.find(item => item.id === row.course_id)?.name ?? "Course", batchName: batch?.name ?? "Batch", branch: (batch?.branch ?? null) as Branch | null, classTime: batch?.class_time ?? null, payable: Number(balance?.payable ?? 0), paid: Number(balance?.paid ?? 0), due: Number(balance?.due ?? 0) };
      });
      portalPayments = (paymentResult.data ?? []) as StudentPortalPayment[];
    }
    setData({ student: studentRow as StudentPortalData["student"], enrollments: portalEnrollments, payments: portalPayments });
    setLoading(false);
  }, [user]);

  useEffect(() => { if (!authLoading && profile?.role === "student") { setLoading(true); void reload(); } }, [authLoading, profile?.role, reload]);

  if (authLoading) return <main className="grid min-h-screen place-items-center bg-[#f6f8fc] text-sm text-slate-500"><LoaderCircle className="animate-spin text-blue-600"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  if (loading) return <main className="grid min-h-screen place-items-center bg-[#f6f8fc] text-sm text-slate-500"><LoaderCircle className="animate-spin text-blue-600"/></main>;

  return <PortalDataContext.Provider value={{ data, reload, loading, error }}><div className="student-shell min-h-screen overflow-x-clip bg-[var(--page-background)] text-[var(--text-primary)]"><aside className="app-rail no-print fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col border-r border-[var(--border)] bg-[var(--surface)] px-2 py-5 md:flex lg:w-[240px] lg:px-4 lg:py-6"><Brand/><nav aria-label="Student navigation" className="mt-8 flex flex-1 flex-col gap-1"><NavItems/></nav><div className="border-t border-[var(--border)] pt-4"><div className="flex items-center gap-3 px-2 py-2"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-[14px] font-semibold text-[var(--text-secondary)]">{(data.student?.full_name || "S").slice(0, 1).toUpperCase()}</span><div className="user-details min-w-0 flex-1"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{data.student?.full_name || "Student"}</p><span className="inline-flex rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">Student</span></div><button onClick={() => void signOut()} title="Log out" aria-label="Log out" className="grid min-h-10 min-w-10 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><LogOut size={20} strokeWidth={1.75}/></button></div></div></aside><header className="no-print fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 md:hidden"><Brand/><details className="relative"><summary aria-label="Account menu" className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full bg-[var(--accent-50)] text-[14px] font-semibold text-[var(--accent-700)]">{(data.student?.full_name || "S").slice(0, 1).toUpperCase()}</summary><div className="soft-shadow absolute right-0 top-12 z-40 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{data.student?.full_name || "Student"}</p><p className="mb-2 text-[12px] text-[var(--text-muted)]">Student</p><button onClick={() => void signOut()} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-[14px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><LogOut size={18} strokeWidth={1.75}/>Log out</button></div></details></header><main className="student-content" >{error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><span>{error}</span><button onClick={() => void reload()} className="min-h-11 px-2 font-medium underline">Retry</button></div>}<Outlet/></main><nav aria-label="Student navigation" className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border)] bg-[var(--surface)] px-2 pb-[env(safe-area-inset-bottom)] pt-1 md:hidden"><NavItems mobile/></nav></div></PortalDataContext.Provider>;
}

function Brand() { return <div className="flex items-center gap-3 px-1 lg:px-2"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--accent-600)] text-white"><BookOpen size={20} strokeWidth={1.75}/></span><span className="brand-label text-[16px] font-semibold text-[var(--text-primary)]">Binary Academy</span></div>; }
function NavItems({ mobile = false }: { mobile?: boolean }) { const items = [{ to: "/student", label: "Home", icon: Home, end: true }, { to: "/student/fees", label: "Fees", icon: CreditCard }, { to: "/student/attendance", label: "Attendance", icon: CalendarCheck }, { to: "/student/notices", label: "Notices", icon: Bell }, { to: "/student/classes", label: "Classes", icon: Video }, { to: "/student/materials", label: "Materials", icon: FolderOpen }, { to: "/student/results", label: "Results", icon: Award }]; return <>{items.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} title={!mobile ? label : undefined} aria-label={label} className={({ isActive }) => `nav-link relative flex min-h-10 items-center gap-3 rounded-lg text-[14px] font-medium transition-colors duration-150 ${mobile ? "min-h-11 min-w-0 flex-1 flex-col justify-center gap-1 px-1 py-1 text-[12px]" : "px-3 py-2"} ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"}`}><Icon size={20} strokeWidth={1.75}/><span className={`nav-label ${mobile ? "max-w-full truncate" : ""}`}>{label}</span></NavLink>)}</>; }
