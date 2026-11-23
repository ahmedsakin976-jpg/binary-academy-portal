import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { Skeleton } from "@/components/design-system";
import { BinaryLoader } from "@/components/LoadingStates";
import { useAuth } from "@/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import "@/components/student/student-theme.css";

type Branch = "muktarpara" | "satpai" | "online";

export type StudentPortalEnrollment = { 
  id: string; 
  course_id: string; 
  batch_id: string; 
  status: string; 
  enrolled_on: string | null; 
  courseName: string; 
  batchName: string; 
  branch: Branch | null; 
  classTime: string | null; 
  payable: number; 
  paid: number; 
  due: number 
};

export type StudentPortalPayment = { 
  id: string; 
  enrollment_id: string; 
  amount: number; 
  method: "bkash" | "nagad" | "cash"; 
  trx_id: string | null; 
  status: "pending" | "approved" | "rejected"; 
  submitted_at: string; 
  reviewed_at: string | null; 
  note: string | null 
};

export type StudentPortalData = { 
  student: { 
    id: string; 
    full_name: string; 
    phone: string; 
    branch: Branch | null 
  } | null; 
  enrollments: StudentPortalEnrollment[]; 
  payments: StudentPortalPayment[] 
};

type PortalContext = { 
  data: StudentPortalData; 
  reload: () => Promise<void>; 
  loading: boolean; 
  error: string 
};

const PortalDataContext = createContext<PortalContext | null>(null);

// ✅ The export keyword is explicitly here so StudentHome can import it
export function useStudentPortal() {
  const value = useContext(PortalDataContext);
  if (!value) throw new Error("useStudentPortal must be used inside StudentPortalLayout");
  return value;
}

export default function StudentPortalLayout() {
  const { user, profile, loading: authLoading } = useAuth();
  const [data, setData] = useState<StudentPortalData>({ student: null, enrollments: [], payments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!user) return;
    setError("");
    
    const { data: studentRow, error: studentError } = await supabase
      .from("students")
      .select("id, full_name, phone, branch")
      .eq("user_id", user.id)
      .single();
      
    if (studentError || !studentRow) {
      setError(studentError?.code === "PGRST116" ? "Student profile not found. Please contact Binary Academy." : "Could not load your student profile.");
      setLoading(false);
      return;
    }
    
    const { data: enrollmentData, error: enrollmentError } = await supabase
      .from("enrollments")
      .select("id, course_id, batch_id, status, enrolled_on")
      .eq("student_id", studentRow.id)
      .order("enrolled_on", { ascending: false });
      
    if (enrollmentError) { 
      setError("Could not load your enrollments."); 
      setLoading(false); 
      return; 
    }
    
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
      
      if (courseResult.error || batchResult.error || balanceResult.error || paymentResult.error) { 
        setError("Could not load enrollment or fee details."); 
        setLoading(false); 
        return; 
      }
      
      const courses = courseResult.data ?? [];
      const batches = batchResult.data ?? [];
      const balances = balanceResult.data ?? [];
      
      portalEnrollments = enrollmentRows.map(row => {
        const batch = batches.find(item => item.id === row.batch_id);
        const balance = balances.find(item => item.enrollment_id === row.id);
        return { 
          id: row.id, 
          course_id: row.course_id, 
          batch_id: row.batch_id, 
          status: row.status, 
          enrolled_on: row.enrolled_on, 
          courseName: courses.find(item => item.id === row.course_id)?.name ?? "Course", 
          batchName: batch?.name ?? "Batch", 
          branch: (batch?.branch ?? null) as Branch | null, 
          classTime: batch?.class_time ?? null, 
          payable: Number(balance?.payable ?? 0), 
          paid: Number(balance?.paid ?? 0), 
          due: Number(balance?.due ?? 0) 
        };
      });
      portalPayments = (paymentResult.data ?? []) as StudentPortalPayment[];
    }
    
    setData({ student: studentRow as StudentPortalData["student"], enrollments: portalEnrollments, payments: portalPayments });
    setLoading(false);
  }, [user]);

  useEffect(() => { 
    if (!authLoading && profile?.role === "student") { 
      setLoading(true); 
      void reload(); 
    } 
  }, [authLoading, profile?.role, reload]);

  if (authLoading) return <div className="student-theme"><BinaryLoader/></div>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  if (loading) return <main className="student-theme mx-auto max-w-6xl space-y-4 px-4 py-5"><Skeleton className="h-20 rounded-2xl"/><div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-72 rounded-2xl"/><Skeleton className="h-72 rounded-2xl"/></div></main>;

  return (
    <PortalDataContext.Provider value={{ data, reload, loading, error }}>
      <div className="student-theme">
        {error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">
            <span className="break-words">{error}</span>
            <button onClick={() => void reload()} className="min-h-11 px-2 font-medium underline">Retry</button>
          </div>
        )}
        <Outlet/>
      </div>
    </PortalDataContext.Provider>
  );
}