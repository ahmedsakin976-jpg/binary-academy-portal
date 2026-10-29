import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Navigate, NavLink, Outlet } from "react-router-dom";
import { BookOpen, CalendarCheck, CreditCard, Home, LoaderCircle, LogOut } from "lucide-react";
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

  return <PortalDataContext.Provider value={{ data, reload, loading, error }}><div className="min-h-screen overflow-x-clip bg-[#f6f8fc] text-slate-900 lg:pl-64"><aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-200 bg-white px-5 py-7 lg:flex"><Brand/><nav className="mt-10 space-y-1"><NavItems/></nav><button onClick={() => void signOut()} className="mt-auto flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-500 hover:bg-red-50 hover:text-red-700"><LogOut size={18}/>Log out</button></aside><div className="mx-auto max-w-6xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 sm:px-7 sm:pt-8 lg:px-10 lg:pb-10"><header className="mb-6 flex items-center justify-between rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm lg:hidden"><Brand/><button onClick={() => void signOut()} className="grid min-h-11 min-w-11 place-items-center rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-700" aria-label="Log out"><LogOut size={18}/></button></header>{error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><span>{error}</span><button onClick={() => void reload()} className="min-h-11 px-2 font-bold underline">Retry</button></div>}<Outlet/></div><nav aria-label="Student navigation" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 px-4 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden"><NavItems/></nav></div></PortalDataContext.Provider>;
}

function Brand() { return <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white"><BookOpen size={21}/></div><div><p className="text-sm font-bold">Binary Academy</p><p className="text-xs text-slate-500">Student portal</p></div></div>; }
function NavItems() { return <><NavLink to="/student" end className={({ isActive }) => `flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold lg:flex-none lg:justify-start ${isActive ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50"}`}><Home size={18}/>Home</NavLink><NavLink to="/student/fees" className={({ isActive }) => `flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold lg:flex-none lg:justify-start ${isActive ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50"}`}><CreditCard size={18}/>Fees</NavLink><NavLink to="/student/attendance" className={({ isActive }) => `flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold lg:flex-none lg:justify-start ${isActive ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50"}`}><CalendarCheck size={18}/>Attendance</NavLink></>; }
