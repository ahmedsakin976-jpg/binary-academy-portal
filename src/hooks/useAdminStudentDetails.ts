import { useQuery } from "@tanstack/react-query";
import { monthEnd } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
export type Student = { id: string; full_name: string; phone: string; student_code: string | null; guardian_name: string | null; guardian_phone: string | null; school: string | null; ssc_year: number | null; address: string | null; branch: Branch | null; status: "active" | "dropped"; created_at: string | null };
export type Enrollment = { id: string; batch_id: string; course_id: string; total_fee: number; status: string; enrolled_on: string | null; batch: { name: string; branch: Branch | null; class_time: string | null } | null; course: { name: string } | null };
export type AttendanceStatus = "present" | "absent" | "late" | "excused";
export type AttendanceSummary = { total_days: number; present: number; late: number; absent: number; excused: number };
export type Payment = { id: string; enrollment_id: string; amount: number; method: "cash" | "bkash" | "nagad"; status: "pending" | "approved" | "rejected"; trx_id: string | null; submitted_at: string; note: string | null };
export type LoginStatus = { student_id: string; has_login: boolean; must_change: boolean };

export const studentDetailKeys = {
  all: ["admin", "student"] as const,
  detail: (id: string) => [...studentDetailKeys.all, id] as const,
  attendance: (id: string, month: string) => [...studentDetailKeys.detail(id), "attendance", month] as const,
  payments: (id: string, enrollmentIds: string[]) => [...studentDetailKeys.detail(id), "payments", ...enrollmentIds] as const,
  login: (id: string) => [...studentDetailKeys.detail(id), "login"] as const,
};

export function useStudentDetails(id?: string) {
  return useQuery({
    queryKey: studentDetailKeys.detail(id ?? ""),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("students").select("id, full_name, phone, student_code, guardian_name, guardian_phone, school, ssc_year, address, branch, status, created_at").eq("id", id!).maybeSingle();
      if (error) throw error;
      if (!data) return { student: null, enrollments: [] as Enrollment[] };
      const { data: rows, error: enrollError } = await supabase.from("enrollments").select("id, batch_id, course_id, total_fee, status, enrolled_on, batch:batches(name, branch, class_time), course:courses(name)").eq("student_id", id!).order("enrolled_on", { ascending: false });
      if (enrollError) throw enrollError;
      return { student: data as Student, enrollments: (rows ?? []) as unknown as Enrollment[] };
    },
  });
}

export function useStudentAttendance(id: string | undefined, month: string) {
  return useQuery({
    queryKey: studentDetailKeys.attendance(id ?? "", month),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const [summaryResult, dayResult] = await Promise.all([
        supabase.from("attendance_summary").select("total_days, present, late, absent, excused").eq("student_id", id!),
        supabase.from("attendance").select("attendance_date, status").eq("student_id", id!).gte("attendance_date", `${month}-01`).lte("attendance_date", monthEnd(`${month}-01`)).order("attendance_date"),
      ]);
      if (summaryResult.error) throw summaryResult.error;
      if (dayResult.error) throw dayResult.error;
      const summary = (summaryResult.data ?? []).reduce((acc, row) => ({ total_days: acc.total_days + Number(row.total_days ?? 0), present: acc.present + Number(row.present ?? 0), late: acc.late + Number(row.late ?? 0), absent: acc.absent + Number(row.absent ?? 0), excused: acc.excused + Number(row.excused ?? 0) }), { total_days: 0, present: 0, late: 0, absent: 0, excused: 0 });
      const days = Object.fromEntries((dayResult.data ?? []).map(row => [row.attendance_date, row.status as AttendanceStatus]));
      return { summary, days };
    },
  });
}

export function useStudentPayments(id: string | undefined, enrollmentIds: string[]) {
  return useQuery({
    queryKey: studentDetailKeys.payments(id ?? "", enrollmentIds),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!enrollmentIds.length) return [] as Payment[];
      const { data, error } = await supabase.from("payments").select("id, enrollment_id, amount, method, status, trx_id, submitted_at, note").in("enrollment_id", enrollmentIds).order("submitted_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Payment[];
    },
  });
}

export function useStudentLoginStatus(id?: string) {
  return useQuery({
    queryKey: studentDetailKeys.login(id ?? ""),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_login_status");
      if (error) throw error;
      return ((data ?? []) as LoginStatus[]).find(row => row.student_id === id) ?? { student_id: id!, has_login: false, must_change: false };
    },
  });
}
