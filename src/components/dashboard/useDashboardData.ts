import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
export type OverviewData = {
  generated_at: string;
  month: string;
  attention: { pending_payments: number; pending_amount: number; new_applications: number; dues_30_plus: number; no_login: number; password_not_changed: number; unenrolled: number };
  stats: { active_students: number; new_students: number; new_students_prev: number; collected: number; collected_prev: number; total_due: number; students_with_due: number; payable_total: number; paid_total: number; collection_rate: number | null; attendance_7d: number | null; attendance_prev_7d: number | null; attendance_records_7d: number | null };
  monthly_collection: { month: string; label: string; total: number }[];
  top_dues: { student_id: string; name: string; phone: string | null; guardian_phone: string | null; course: string; batch: string; due: number; days_since: number }[];
  recent_activity: { type: "payment_approved" | "payment_pending" | "inquiry" | "student_added"; who: string; amount: number | null; at: string }[];
};
export type TodayData = {
  sessions_today: { batch_id: string; batch: string; starts_at: string; platform: string; attendance_marked: boolean }[];
  open_quizzes: { title: string; batch: string; closes_at: string; taken: number; eligible: number }[];
  followups: { overdue: number; today: number; next7: number };
};
export type FinanceData = {
  payment_methods: { method: "bkash" | "nagad" | "cash"; count: number; amount: number }[];
  due_ageing: { bucket: "0-30" | "31-60" | "61+"; students: number; amount: number }[];
  course_revenue: { course: string; collected: number; due: number; students: number }[];
  branch_comparison: { branch: string; collected: number; due: number; students: number }[];
};
export type StudentsData = {
  admissions: { month?: string; label: string; students: number }[];
  inquiry_funnel: { status: "new" | "contacted" | "admitted" | "closed"; count: number }[];
  batch_sizes: { batch: string; branch: string; course: string; students: number }[];
  status_counts: { active: number; dropped: number; enrolled: number; not_enrolled: number };
  course_mix: { course: string; students: number }[];
  branch_mix: { branch: string; students: number }[];
};
export type AcademicsData = {
  attendance_weekly: { week_start: string; label: string; records: number; percent: number | null }[];
  attendance_weekday: { dow: number; day: string; records: number; absent: number; absent_pct: number | null }[];
  quiz_participation: { quiz: string; batch: string; closed_on: string; eligible: number; taken: number; avg_percent: number | null }[];
};
export type IndexRow = { band: string | null };
type QueryState<T> = { data: T | null; loading: boolean; error: string | null; retry: () => Promise<void> };

function useDashboardLoader<T>(request: () => Promise<T>, filterKey: string) {
  const [result, setResult] = useState<{ key: string; data: T | null; error: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const requestCount = useRef(0);
  useLayoutEffect(() => {
    requestCount.current += 1;
    setResult(null);
    setLoading(false);
  }, [filterKey]);
  const run = useCallback(async () => {
    const current = ++requestCount.current;
    setResult({ key: filterKey, data: null, error: null });
    setLoading(true);
    try {
      const data = await request();
      if (current === requestCount.current) setResult({ key: filterKey, data, error: null });
    } catch (caught: unknown) {
      if (current === requestCount.current) setResult({ key: filterKey, data: null, error: caught instanceof Error ? caught.message : "Could not load dashboard data." });
    } finally {
      if (current === requestCount.current) setLoading(false);
    }
  }, [request, filterKey]);
  return { data: result?.key === filterKey ? result.data : null, loading: loading || result?.key !== filterKey, error: result?.key === filterKey ? result.error : null, run };
}

export function useDashboardData({ branch, month, enabled }: { branch: Branch | null; month: string | null; enabled: boolean }) {
  const overviewRequest = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_dash_overview", { p_branch: branch, p_month: month });
    if (error) throw error;
    return data as unknown as OverviewData | null;
  }, [branch, month]);
  const todayRequest = useCallback(async () => {
    const { data, error } = await supabase.rpc("staff_dash_today");
    if (error) throw error;
    return data as unknown as TodayData | null;
  }, [branch, month]);
  const financeRequest = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_dash_finance", { p_branch: branch, p_month: month });
    if (error) throw error;
    return data as unknown as FinanceData | null;
  }, [branch, month]);
  const studentsRequest = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_dash_students", { p_branch: branch });
    if (error) throw error;
    return data as unknown as StudentsData | null;
  }, [branch]);
  const academicsRequest = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_dash_academics", { p_branch: branch });
    if (error) throw error;
    return data as unknown as AcademicsData | null;
  }, [branch]);
  const indexRequest = useCallback(async () => {
    const { data, error } = await supabase.rpc("staff_index_overview", { p_batch_id: null });
    if (error) throw error;
    return (data ?? []) as unknown as IndexRow[];
  }, []);

  const filterKey = `${branch ?? "all"}:${month ?? "current"}`;
  const branchKey = branch ?? "all";
  const overview = useDashboardLoader(overviewRequest, filterKey);
  const today = useDashboardLoader(todayRequest, filterKey);
  const finance = useDashboardLoader(financeRequest, filterKey);
  const students = useDashboardLoader(studentsRequest, branchKey);
  const academics = useDashboardLoader(academicsRequest, branchKey);
  const index = useDashboardLoader(indexRequest, "index");
  const studentsRequested = useRef(false);
  const academicsRequested = useRef(false);
  const indexRequested = useRef(false);
  const lastMainFilter = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      lastMainFilter.current = null;
      return;
    }
    const filterKey = `${branch ?? "all"}:${month ?? "current"}`;
    if (filterKey === lastMainFilter.current) return;
    lastMainFilter.current = filterKey;
    void overview.run();
    void today.run();
    void finance.run();
  }, [enabled, branch, month, overview.run, today.run, finance.run]);
  useEffect(() => { if (enabled && studentsRequested.current) void students.run(); }, [enabled, branch, students.run]);
  useEffect(() => { if (enabled && academicsRequested.current) void academics.run(); }, [enabled, branch, academics.run]);

  const loadStudents = useCallback(() => {
    studentsRequested.current = true;
    return students.run();
  }, [students.run]);
  const loadAcademics = useCallback(() => {
    academicsRequested.current = true;
    return academics.run();
  }, [academics.run]);
  const loadIndex = useCallback(() => {
    indexRequested.current = true;
    return index.run();
  }, [index.run]);
  const ensureStudents = useCallback(() => studentsRequested.current ? Promise.resolve() : loadStudents(), [loadStudents]);
  const ensureAcademics = useCallback(() => academicsRequested.current ? Promise.resolve() : loadAcademics(), [loadAcademics]);
  const ensureIndex = useCallback(() => indexRequested.current ? Promise.resolve() : loadIndex(), [loadIndex]);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const tasks: Promise<void>[] = [overview.run(), today.run(), finance.run()];
    if (studentsRequested.current) tasks.push(students.run());
    if (academicsRequested.current) tasks.push(academics.run());
    if (indexRequested.current) tasks.push(index.run());
    await Promise.all(tasks);
  }, [enabled, overview.run, today.run, finance.run, students.run, academics.run, index.run]);

  const hiddenAt = useRef<number | null>(null);
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") hiddenAt.current = Date.now();
      else if (hiddenAt.current != null) {
        const awayFor = Date.now() - hiddenAt.current;
        hiddenAt.current = null;
        if (awayFor > 5 * 60 * 1000) void refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [refresh]);

  const state = <T,>(query: { data: T | null; loading: boolean; error: string | null; run: () => Promise<void> }): QueryState<T> => ({ ...query, retry: query.run });
  return {
    overview: state(overview), today: state(today), finance: state(finance), students: state(students), academics: state(academics), index: state(index),
    ensureStudents, ensureAcademics, ensureIndex, loadStudents, loadAcademics, loadIndex, refresh,
  };
}
