import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Navigate, NavLink, Outlet } from "react-router-dom";
import { CalendarCheck, CreditCard, Home, LoaderCircle, LogOut } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { BrandMark } from "@/components/design-system";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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

  return <PortalDataContext.Provider value={{ data, reload, loading, error }}><div className="min-h-screen overflow-x-clip bg-[var(--page-background)] text-[var(--text-primary)] md:pl-[72px] lg:pl-60"><aside className="fixed inset-y-0 left-0 z-20 hidden w-[72px] flex-col border-r border-[var(--border)] bg-[var(--surface)] px-2 py-5 md:flex lg:w-60 lg:px-4 lg:py-6"><Brand/><nav className="mt-8 space-y-1"><NavItems/></nav><div className="mt-auto border-t border-[var(--border)] pt-4"><div className="mb-3 hidden items-center gap-2 lg:flex"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-secondary)]">{data.student?.full_name?.trim().charAt(0).toUpperCase() || "S"}</span><div className="min-w-0"><p className="truncate text-sm font-medium text-[var(--text-primary)]">{data.student?.full_name || "Student"}</p><p className="text-xs text-[var(--text-muted)]">Student</p></div></div><button onClick={() => void signOut()} aria-label="Log out" title="Log out" className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] lg:justify-start lg:px-3"><LogOut size={18}/><span className="md:sr-only lg:not-sr-only">Log out</span></button></div></aside><div className="mx-auto max-w-6xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-0 sm:px-7 md:pb-10 lg:px-10"><header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 md:hidden"><Brand/><AccountMenu signOut={signOut}/></header>{error && <div role="alert" className="my-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--status-danger-text)] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]"><span>{error}</span><button onClick={() => void reload()} className="min-h-11 px-2 font-medium underline">Retry</button></div>}<Outlet/></div><nav aria-label="Student navigation" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border)] bg-[var(--surface)] px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 md:hidden"><NavItems/></nav></div></PortalDataContext.Provider>;
}

function Brand() { return <div className="flex min-w-0 items-center justify-center gap-3 lg:justify-start lg:px-2"><BrandMark className="h-8 w-8 shrink-0"/><div className="hidden min-w-0 lg:block"><p className="truncate text-base font-semibold text-[var(--text-primary)]">Binary Academy</p><p className="text-xs text-[var(--text-muted)]">Student portal</p></div></div>; }
function NavItems() { const links = [{ to: "/student", label: "Home", icon: Home, end: true }, { to: "/student/fees", label: "Fees", icon: CreditCard, end: false }, { to: "/student/attendance", label: "Attendance", icon: CalendarCheck, end: false }]; return <>{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} title={label} aria-label={label} className={({ isActive }) => `ds-nav-link min-h-11 flex-1 flex-col justify-center gap-0.5 px-1 text-xs md:flex-none md:flex-row md:justify-center md:gap-3 md:px-0 md:text-sm lg:justify-start lg:px-3 ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : ""}`}><Icon size={20} strokeWidth={1.75}/><span className="md:sr-only lg:not-sr-only">{label}</span></NavLink>)}</>; }
function AccountMenu({ signOut }: { signOut: () => Promise<void> }) { return <DropdownMenu><DropdownMenuTrigger asChild><button aria-label="Open account menu" className="grid h-9 w-9 place-items-center rounded-full bg-[var(--accent-50)] text-sm font-semibold text-[var(--accent-700)]">S</button></DropdownMenuTrigger><DropdownMenuContent align="end" className="z-[60] min-w-48 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--text-primary)] shadow-[var(--floating-shadow)]"><DropdownMenuLabel className="px-3 py-2 font-medium">Student account</DropdownMenuLabel><DropdownMenuSeparator className="bg-[var(--border)]"/><DropdownMenuItem onSelect={() => void signOut()} className="min-h-11 cursor-pointer rounded-lg px-3 text-sm text-[var(--text-secondary)] focus:bg-[var(--surface-subtle)]"><LogOut size={16} className="mr-2"/>Log out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>; }
