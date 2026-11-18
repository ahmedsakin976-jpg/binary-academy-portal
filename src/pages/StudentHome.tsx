import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Skeleton } from "@/components/design-system";
import { useAuth } from "@/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import { todayInDhaka } from "@/lib/dhakaDate";
import StudentHomeDashboard from "@/components/student/StudentHomeDashboard";

type Batch = { batch_id: string; name: string; branch: string; course: string; class_time: string; enrolled_on: string };
type NextItem =
  | { type: "quiz"; quiz_id: string; title: string; batch: string; opens_at: string; closes_at: string; state: "not_started" | "in_progress" | "upcoming"; seconds_left: number }
  | { type: "payment_rejected"; amount: number; note: string; at: string }
  | { type: "result"; title: string; exam_date: string; percent: number }
  | { type: "material"; title: string; kind: string; batch: string; created_at: string };
type Score = { title: string; percent: number; finished_on: string; perfect: boolean; closed: boolean };
type BadgeItem = { key: string; name: string; description: string; earned: boolean; earned_on: string | null; recent: boolean; progress: { done: number; of: number } | null };
type HomeData = {
  generated_at: string;
  student: { id: string; name: string; code: string };
  batches: Batch[];
  next_up: NextItem[];
  index: {
    index: number | null; band: "strong" | "on_track" | "needs_attention"; enough_data: boolean;
    exam: number | null; quiz: number | null; attendance: number | null; consistency: number | null;
    exam_count: number; quiz_taken: number; quiz_total: number; attendance_days: number;
    focus: "exam" | "quiz" | "attendance" | "consistency"; trend: "up" | "down" | "steady" | "unknown"; trend_change: number | null;
  };
  points: {
    lifetime: number; this_month: number; last_month: number;
    breakdown_lifetime: { quiz: number; exam: number; attendance: number; perfect_weeks: number; total: number };
    breakdown_month: { quiz: number; exam: number; attendance: number; perfect_weeks: number; total: number };
    level: { level: number; name: string; min_points: number; next_level: number | null; next_name: string | null; next_at: number | null; points_to_next: number | null; progress_pct: number };
  };
  streaks: { attendance_days: number; quizzes: number };
  badges: BadgeItem[];
  recent_scores: Score[];
  fees: { payable: number; paid: number; due: number; pending_amount: number; pending_count: number };
};
export type HistoryRow = { week_end: string; index_score: number | null };
export type RankRow = { place: number; student_name: string; avg_percent: number; quizzes_taken: number; quizzes_total: number; total_time_seconds: number; is_me: boolean };
export type Notice = { id: string; title: string; body: string; is_pinned: boolean; created_at: string };
export type SectionState<T> = { data: T | null; loading: boolean; error: string };
export type { Batch, BadgeItem, HomeData, NextItem, Score };

const monthDhaka = () => `${todayInDhaka().slice(0, 7)}-01`;
const requestError = (error: unknown) => error instanceof Error ? error.message : typeof error === "object" && error !== null && "message" in error ? String(error.message) : "Could not load this section.";

function useSection<T>() {
  const [state, setState] = useState<SectionState<T>>({ data: null, loading: true, error: "" });
  const run = useCallback(async (request: () => Promise<T>) => {
    setState(current => ({ ...current, loading: true, error: "" }));
    try {
      setState({ data: await request(), loading: false, error: "" });
    } catch (error) {
      setState(current => ({ ...current, loading: false, error: requestError(error) }));
    }
  }, []);
  return [state, run] as const;
}

export default function StudentHome() {
  const { user, profile, loading: authLoading } = useAuth();
  const [home, runHome] = useSection<HomeData>();
  const [history, runHistory] = useSection<HistoryRow[]>();
  const [leaderboard, runLeaderboard] = useSection<RankRow[]>();
  const [notice, runNotice] = useSection<Notice | null>();
  const [batchId, setBatchId] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const loadHome = useCallback(() => runHome(async () => {
    const { data, error } = await supabase.rpc("student_home");
    if (error) throw error;
    return data as HomeData;
  }), [runHome]);

  const loadNotice = useCallback(() => runNotice(async () => {
    const { data, error } = await supabase.from("notices").select("id, title, body, is_pinned, created_at").order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(1);
    if (error) throw error;
    return (data?.[0] as Notice | undefined) ?? null;
  }), [runNotice]);

  useEffect(() => {
    if (profile?.role !== "student") return;
    void loadHome();
    void loadNotice();
  }, [profile?.role, loadHome, loadNotice]);

  const studentId = home.data?.student.id;
  const batches = home.data?.batches ?? [];
  const activeBatchId = batches.some(batch => batch.batch_id === batchId) ? batchId : batches[0]?.batch_id ?? "";

  const loadHistory = useCallback(() => runHistory(async () => {
    if (!studentId) return [];
    const { data, error } = await supabase.rpc("student_index_history", { p_student_id: studentId, p_weeks: 12 });
    if (error) throw error;
    return (data ?? []) as HistoryRow[];
  }), [runHistory, studentId]);

  const loadLeaderboard = useCallback(() => runLeaderboard(async () => {
    if (!activeBatchId) return [];
    const { data, error } = await supabase.rpc("monthly_quiz_leaderboard", { p_batch_id: activeBatchId, p_month: monthDhaka() });
    if (error) throw error;
    return (data ?? []) as RankRow[];
  }), [runLeaderboard, activeBatchId]);

  useEffect(() => {
    if (studentId) void loadHistory();
  }, [studentId, loadHistory]);
  useEffect(() => {
    if (home.data) void loadLeaderboard();
  }, [home.data, loadLeaderboard]);

  const monthLabel = useMemo(() => new Date(`${monthDhaka()}T00:00:00+06:00`).toLocaleDateString("en-US", { timeZone: "Asia/Dhaka", month: "long" }), []);

  if (authLoading) return <main className="student-theme mx-auto max-w-6xl space-y-4 px-4 py-5"><Skeleton className="h-20"/><div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-80"/><Skeleton className="h-80"/></div></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;

  return <StudentHomeDashboard home={home} history={history} leaderboard={leaderboard} notice={notice} batches={batches} activeBatchId={activeBatchId} setBatchId={setBatchId} monthLabel={monthLabel} loadHome={loadHome} loadHistory={loadHistory} loadLeaderboard={loadLeaderboard} loadNotice={loadNotice} rulesOpen={rulesOpen} setRulesOpen={setRulesOpen} showMore={showMore} setShowMore={setShowMore}/>;
}
