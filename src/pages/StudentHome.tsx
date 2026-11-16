import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Award, BookOpenCheck, Check, ChevronRight, Clock3, Crown, Flame, FolderOpen, Info, MapPin, Sparkles, Star, Target, TrendingUp, Zap } from "lucide-react";
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, Modal, Select, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import { todayInDhaka } from "@/lib/dhakaDate";
import PointsGuide from "@/components/student/PointsGuide";
import { StudentRoadmap } from "@/components/student/StudentRoadmap";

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
type HistoryRow = { week_end: string; index_score: number | null };
type RankRow = { place: number; student_name: string; avg_percent: number; quizzes_taken: number; quizzes_total: number; total_time_seconds: number; is_me: boolean };
type Notice = { id: string; title: string; body: string; is_pinned: boolean; created_at: string };
type SectionState<T> = { data: T | null; loading: boolean; error: string };

const branchNames: Record<string, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const focusTips: Record<string, string> = {
  exam: "Sitting your next exam will help lift your index.",
  quiz: "Taking your next quiz will help lift your index.",
  attendance: "Attending every class this week will lift your index.",
  consistency: "A steady study routine will help lift your index.",
};
const money = (amount: number) => `৳ ${Number(amount || 0).toLocaleString("en-US")}`;
const dateDhaka = (value: string) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" });
const monthDhaka = () => `${todayInDhaka().slice(0, 7)}-01`;
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("");
const shortName = (name: string) => { const parts = name.trim().split(/\s+/); return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0]; };
const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", hour: "2-digit", hour12: false }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};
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

function SectionFailure({ message, retry }: { message: string; retry: () => void }) {
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600"><span>{message}</span><Button variant="secondary" onClick={retry}>Retry</Button></div>;
}

function DashboardSkeleton({ className = "h-40" }: { className?: string }) { return <Skeleton className={className}/>; }

function countdown(closesAt: string, now: number) {
  const seconds = Math.max(0, Math.floor((new Date(closesAt).getTime() - now) / 1000));
  if (seconds <= 0) return "Closed";
  const days = Math.floor(seconds / 86400);
  if (days > 0) return `Closes in ${days} day${days === 1 ? "" : "s"}`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `Closes in ${hours} h ${minutes} m`;
}
function relativeAdded(value: string) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000));
  return days < 1 ? "Added today" : `Added ${days} day${days === 1 ? "" : "s"} ago`;
}

function QuizCountdown({ closesAt }: { closesAt: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);
  return <>{countdown(closesAt, now)}</>;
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

  if (authLoading) return <main className="mx-auto max-w-6xl space-y-4 px-4 py-5"><DashboardSkeleton className="h-20"/><div className="grid gap-4 lg:grid-cols-2"><DashboardSkeleton className="h-80"/><DashboardSkeleton className="h-80"/></div></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;

  const student = home.data?.student;
  const firstBatch = batches[0];
  const firstName = student?.name?.trim().split(/\s+/)[0] || "Student";
  const nextItems = home.data?.next_up ?? [];
  const visibleNext = showMore ? nextItems : nextItems.slice(0, 3);
  const indexData = home.data?.index;
  const pointData = home.data?.points;
  const feeData = home.data?.fees;
  const latestBadge = home.data?.badges.find(badge => badge.recent);
  const ranks = leaderboard.data ?? [];
  const podium = ranks.filter(row => row.place <= 3);
  const ownRank = ranks.find(row => row.is_me);
  const scores = home.data?.recent_scores ?? [];
  const badges = home.data?.badges ?? [];
  const chartData = (history.data ?? []).slice(-12).map(row => ({
    week: row.week_end,
    score: row.index_score == null ? undefined : Number(row.index_score),
  }));
  const level = pointData?.level;
  const pendingBadges = [
    ["Take your first quiz", pointData?.breakdown_lifetime.quiz ?? 0],
    ["Attend a class", pointData?.breakdown_lifetime.attendance ?? 0],
    ["Sit an exam", pointData?.breakdown_lifetime.exam ?? 0],
  ] as const;
  const bandName = indexData?.band === "strong" ? "Strong" : indexData?.band === "on_track" ? "On track" : "Needs focus";
  const progressScore = Math.max(0, Math.min(100, Number(indexData?.index ?? 0)));
  const focusTip = indexData?.focus ? focusTips[indexData.focus] : "Keep learning consistently to build your index.";
  const trendLine = indexData?.trend === "up" ? `Up ${Number(indexData.trend_change ?? 0)} points in the last 30 days` : indexData?.trend === "down" ? `Down ${Math.abs(Number(indexData.trend_change ?? 0))} points in the last 30 days` : indexData?.trend === "steady" ? "Steady" : "Not enough history yet";

  const gapMessage = () => {
    if (!ownRank) return "";
    const score = Number(ownRank.avg_percent);
    if (ownRank.place === 1) {
      const next = ranks.find(row => row.place > ownRank.place);
      return next ? `You lead by ${(score - Number(next.avg_percent)).toFixed(1)} points` : "You are leading the board";
    }
    const ahead = [...ranks].filter(row => row.place < ownRank.place).sort((a, b) => b.place - a.place)[0];
    if (!ahead) return "";
    const difference = Number(ahead.avg_percent) - score;
    return difference === 0 ? `Level with #${ahead.place}` : `${difference.toFixed(1)} points behind #${ahead.place}`;
  };

  const renderNextItem = (item: NextItem, index: number) => {
    if (item.type === "quiz") {
      const upcoming = item.state === "upcoming";
      const underSixHours = !upcoming && new Date(item.closes_at).getTime() - Date.now() < 21600000;
      const opens = new Date(item.opens_at).toLocaleDateString("en-US", { timeZone: "Asia/Dhaka", weekday: "short", hour: "numeric", minute: "2-digit" });
      return <article key={`quiz-${item.quiz_id}-${index}`} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl dark:border-white/10 border border-slate-100 p-4 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"><div className="min-w-0"><p className={`text-xs font-semibold ${underSixHours ? "text-amber-600" : "text-slate-500"}`}>{upcoming ? `Opens ${opens}` : <QuizCountdown closesAt={item.closes_at}/>}</p><h3 className="mt-1 break-words font-semibold text-slate-900 dark:text-white">{item.title}</h3><p className="mt-1 text-xs text-slate-400">{item.batch}</p></div><Link to={upcoming ? "/student/quizzes" : `/student/quizzes/${item.quiz_id}`} className="ds-button ds-button-primary shrink-0">{upcoming ? "View" : item.state === "in_progress" ? "Resume quiz" : "Start quiz"}</Link></article>;
    }
    if (item.type === "payment_rejected") return <article key={`payment-${index}`} className="flex flex-wrap items-center justify-between gap-4 dark:bg-amber-500/10 dark:border-amber-500/20 rounded-2xl bg-amber-50 p-4"><p className="min-w-0 flex-1 text-sm text-slate-700">A payment of {money(Number(item.amount))} was not accepted. {item.note}</p><Link to="/student/fees" className="ds-button ds-button-secondary shrink-0">Submit again</Link></article>;
    if (item.type === "result") return <article key={`result-${index}`} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 p-4"><div><p className="text-xs font-medium uppercase tracking-wider text-slate-400">New result</p><h3 className="mt-1 font-semibold text-slate-900">{item.title}, {Number(item.percent)}%</h3><p className="mt-1 text-xs text-slate-400">{dateDhaka(item.exam_date)}</p></div><Link to="/student/results" className="ds-button ds-button-secondary shrink-0">View result</Link></article>;
    return <article key={`material-${index}`} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 dark:border-white/10 p-4"><div className="min-w-0"><p className="text-xs font-medium uppercase tracking-wider text-slate-400">New material: {item.title}</p><p className="mt-1 text-xs text-slate-400">{relativeAdded(item.created_at)} · {item.batch}</p></div><Link to="/student/materials" className="ds-button ds-button-secondary shrink-0">Open</Link></article>;
  };

  const cardClass = "!rounded-[2rem] !border !border-slate-200 !bg-white !p-6 !shadow-sm md:!p-7 dark:!border-white/10 dark:!bg-slate-900 dark:!backdrop-blur-xl";
  const quizProgress = indexData?.quiz;
  const attendanceProgress = indexData?.attendance;
  const feePercent = feeData && Number(feeData.payable) > 0 ? Math.max(0, Math.min(100, Number(feeData.paid) / Number(feeData.payable) * 100)) : 0;

  return <main className="-mx-4 min-h-screen bg-slate-50 pb-24 dark:bg-slate-950 md:-mx-8 md:-mt-8">
    <header className="rounded-b-[2.5rem] bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800 px-5 pb-14 pt-[76px] text-white md:px-8 md:pb-16 md:pt-12">
      <div className="mx-auto flex max-w-6xl items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-teal-50"><Sparkles size={17}/> {greeting()}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Hello, {firstName}</h1>
          <p className="mt-2 text-sm text-teal-100">{student?.code ?? "Your learning journey, at a glance"}</p>
          {firstBatch && <p className="mt-4 inline-flex max-w-full rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/15">{firstBatch.name} · {branchNames[firstBatch.branch] ?? firstBatch.branch}</p>}
        </div>
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/20 text-lg font-semibold text-white shadow-inner backdrop-blur-md ring-1 ring-white/30 sm:h-16 sm:w-16 sm:text-xl">{student ? initials(student.name) : "S"}</div>
      </div>
    </header>

    <div className="relative z-10 mx-auto -mt-8 max-w-6xl space-y-5 px-4 md:px-6">
      {home.error && <SectionFailure message={home.error} retry={() => void loadHome()}/>}

      <section className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-white/10 dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl rounded-3xl bg-white p-4 shadow-lg shadow-teal-900/10 sm:p-6">
        <div className="flex min-w-0 items-center gap-3 px-1 py-1 sm:gap-4 sm:px-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400 sm:h-14 sm:w-14"><BookOpenCheck size={23}/></span>
          <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 sm:text-xs">Quiz score</p>{home.loading ? <Skeleton className="mt-2 h-8 w-20"/> : home.error ? <p className="mt-1 text-xs text-slate-400">Unavailable</p> : <p className="mt-0.5 tabular-nums text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">{quizProgress == null ? "—" : `${Number(quizProgress).toFixed(0)}%`}</p>}</div>
        </div>
        <div className="flex min-w-0 items-center gap-3 px-3 py-1 sm:gap-4 sm:px-6">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 sm:h-14 sm:w-14"><Check size={23}/></span>
          <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 sm:text-xs">Attendance</p>{home.loading ? <Skeleton className="mt-2 h-8 w-20"/> : home.error ? <p className="mt-1 text-xs text-slate-400">Unavailable</p> : <p className="mt-0.5 tabular-nums text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">{attendanceProgress == null ? "—" : `${Number(attendanceProgress).toFixed(0)}%`}</p>}</div>
        </div>
      </section>

      <Card title="Your course and fees" className={cardClass}>
        {home.loading ? <Skeleton className="h-60"/> : home.error ? <SectionFailure message="Course and fee details unavailable." retry={() => void loadHome()}/> : !firstBatch || !feeData ? <EmptyState title="No active enrollment yet" help="Your course and fee details will appear here when available."/> : <div className="-m-5 overflow-hidden rounded-3xl md:-m-7">
          <div className="bg-slate-50/90 dark:bg-white/5 p-5 sm:p-7">
            <span className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">{firstBatch.course}</span>
            <h2 className="mt-3 text-xl font-semibold text-slate-900 dark:text-white">{firstBatch.name}</h2>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="flex min-w-0 items-start gap-2.5 text-sm text-slate-600"><MapPin size={17} className="mt-0.5 shrink-0 text-teal-600"/><span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-widest text-slate-400">Branch</span><span className="mt-1 block truncate font-medium text-slate-700">{branchNames[firstBatch.branch] ?? firstBatch.branch}</span></span></div>
              <div className="flex min-w-0 items-start gap-2.5 text-sm text-slate-600"><Clock3 size={17} className="mt-0.5 shrink-0 text-teal-600"/><span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-widest text-slate-400">Class time</span><span className="mt-1 block truncate font-medium text-slate-700">{firstBatch.class_time || "Schedule to be confirmed"}</span></span></div>
            </div>
          </div>
          <div className="p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Fee progress</p>{Number(feeData.due) === 0 && <Badge tone="success">Paid in full</Badge>}</div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className={`h-full rounded-full transition-all ${Number(feeData.due) === 0 ? "bg-emerald-500" : "bg-teal-600"}`} style={{ width: `${feePercent}%` }}/></div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"><span className="text-slate-500">{money(Number(feeData.paid))} paid of {money(Number(feeData.payable))}</span>{Number(feeData.due) > 0 ? <span className="font-bold text-red-500">{money(Number(feeData.due))} due</span> : <span className="font-semibold text-emerald-600">All fees paid</span>}</div>
            {Number(feeData.pending_count) > 0 && <p className="mt-2 text-xs text-slate-400">{money(Number(feeData.pending_amount))} waiting for approval</p>}
            <Link to="/student/fees" className={`ds-button ${Number(feeData.due) > 0 ? "ds-button-primary mt-5 w-full justify-center" : "ds-button-secondary mt-5 w-full justify-center"}`}>{Number(feeData.due) > 0 ? "Make a Payment" : "View fees"}<ChevronRight size={17}/></Link>
          </div>
        </div>}
      </Card>

      <StudentRoadmap enrolledOn={firstBatch?.enrolled_on} scores={scores} badges={badges} nextItem={nextItems.find(item => item.type === "quiz" || item.type === "result" || item.type === "material")}/>

      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        <Link to="/student/quizzes" className="group flex min-h-32 items-center justify-between gap-3 dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl rounded-3xl bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:bg-teal-50/70 hover:shadow-lg active:scale-[0.98] sm:p-6">
          <span className="flex min-w-0 items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-700 transition-colors group-hover:bg-white"><BookOpenCheck size={22}/></span><span className="min-w-0"><span className="block text-sm font-semibold text-slate-900 sm:text-base">Quizzes</span><span className="mt-1 block text-xs text-slate-400">Practice and progress</span></span></span><ChevronRight size={19} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-1"/>
        </Link>
        <Link to="/student/materials" className="group flex min-h-32 items-center justify-between gap-3 dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl rounded-3xl bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:bg-indigo-50/70 hover:shadow-lg active:scale-[0.98] sm:p-6">
          <span className="flex min-w-0 items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-white"><FolderOpen size={22}/></span><span className="min-w-0"><span className="block text-sm font-semibold text-slate-900 sm:text-base">Materials</span><span className="mt-1 block text-xs text-slate-400">Your learning resources</span></span></span><ChevronRight size={19} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-1"/>
        </Link>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_.95fr] lg:items-start">
        <div className="space-y-5">
          <Card title="Next up" className={cardClass}>
            {home.loading ? <DashboardSkeleton className="h-32"/> : home.error ? <SectionFailure message="Could not load your upcoming activity." retry={() => void loadHome()}/> : visibleNext.length === 0 ? <EmptyState title="You are all caught up" help="Check your quizzes and class materials for what comes next." icon={Check}/> : <div className="space-y-3">{visibleNext.map(renderNextItem)}{nextItems.length > 3 && <Button variant="ghost" onClick={() => setShowMore(value => !value)}>{showMore ? "Show less" : `Show more (${nextItems.length - 3})`}</Button>}</div>}
          </Card>

          <Card className="!rounded-[2rem] !border !border-slate-200 !bg-white !p-6 !shadow-sm transition-shadow hover:!shadow-md md:!p-7 dark:!border-white/10 dark:!bg-slate-900 dark:!backdrop-blur-xl">
            {home.loading ? <DashboardSkeleton className="h-72"/> : home.error || !indexData ? <SectionFailure message={home.error || "Progress data unavailable."} retry={() => void loadHome()}/> : <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-black uppercase tracking-widest text-slate-600 dark:text-slate-300">My Progress</p>
                {indexData.enough_data && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${indexData.band === "strong" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : indexData.band === "on_track" ? "bg-slate-100 text-slate-700 dark:bg-white/5 dark:text-slate-300" : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"}`}>{bandName}</span>}
              </div>
              {indexData.enough_data ? <>
                <div className="relative mx-auto mt-5 h-32 w-32" role="img" aria-label={`Student Index: ${indexData.index == null ? "not available" : `${Number(indexData.index).toFixed(1)} out of 100`} `}>
                  <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={[{ value: progressScore }, { value: 100 - progressScore }]} dataKey="value" cx="50%" cy="50%" startAngle={90} endAngle={-270} innerRadius={48} outerRadius={58} cornerRadius={8} stroke="none" isAnimationActive animationDuration={700}><Cell fill="var(--accent-600)"/><Cell fill="var(--surface-subtle)"/></Pie></PieChart></ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-900 dark:text-white"><span className="tabular-nums text-3xl font-black">{indexData.index == null ? "—" : Number(indexData.index).toFixed(1)}</span><span className="text-xs font-semibold text-slate-400">/ 100</span></div>
                </div>
                <div className="mx-auto mt-3 w-fit rounded-full bg-slate-100 px-3 py-1 text-center text-xs font-semibold text-slate-600 dark:bg-white/5 dark:text-slate-300">{trendLine}</div>
              </> : <div className="mt-3"><Badge tone="neutral">Getting started</Badge><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Complete these first steps to build your Student Index.</p></div>}
              {!indexData.enough_data ? <ul className="mt-5 space-y-3">{pendingBadges.map(([label, points]) => <li key={label} className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-200"><span className={`grid h-6 w-6 place-items-center rounded-full ${Number(points) > 0 ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-400"}`}>{Number(points) > 0 ? <Check size={15}/> : null}</span>{label}</li>)}</ul> : <>
                {history.loading ? <div className="mt-4"><DashboardSkeleton className="h-12"/></div> : history.error ? <div className="mt-4"><SectionFailure message="Index history unavailable." retry={() => void loadHistory()}/></div> : chartData.filter(point => point.score != null).length >= 3 && <div className="mt-4 h-12" aria-label="Student Index history"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs><linearGradient id="indexFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent-600)" stopOpacity={0.2}/><stop offset="100%" stopColor="var(--accent-600)" stopOpacity={0}/></linearGradient></defs><XAxis dataKey="week" hide/><Tooltip formatter={(value: number) => [`${Number(value).toFixed(1)}`, "Index"]}/><Area type="monotone" dataKey="score" stroke="var(--accent-600)" fill="url(#indexFill)" strokeWidth={2} connectNulls={false} dot={false}/></AreaChart></ResponsiveContainer></div>}
                <div className="my-4 border-t border-slate-100 dark:border-white/10"/>
                <div className="grid grid-cols-2 gap-3">{([ ["Exams", indexData.exam, "bg-indigo-500"], ["Quizzes", indexData.quiz, "bg-teal-500"], ["Attendance", indexData.attendance, "bg-emerald-500"], ["Consistency", indexData.consistency, "bg-violet-500"] ] as [string, number | null, string][]).map(([label, value, fill]) => <div key={label} className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-white/5 dark:bg-white/5"><div className="flex items-center justify-between gap-2"><span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-300">{label}</span>{value == null ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-400">No data yet</span> : <span className="tabular-nums text-sm font-bold text-slate-900 dark:text-white">{Number(value).toFixed(0)}%</span>}</div>{value != null && <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className={`h-full rounded-full ${fill}`} style={{ width: `${Math.max(0, Math.min(100, Number(value)))}%` }}/></div>}</div>)}</div>
              </>}
              <div className="mt-5 flex items-start gap-3 rounded-2xl border border-teal-100 bg-teal-50/70 p-3.5 text-teal-950 dark:border-teal-500/20 dark:bg-teal-500/10 dark:text-teal-200"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300"><Sparkles size={17}/></span><div><p className="text-sm font-semibold">{focusTip}</p><p className="mt-1 text-[10px] font-semibold text-teal-700/70 dark:text-teal-200/70">Based on {Number(indexData.exam_count)} exams, {Number(indexData.quiz_taken)} quizzes and {Number(indexData.attendance_days)} class days</p></div></div>
            </>}</Card>

          <Card className="relative isolate overflow-hidden !rounded-[2rem] !border !border-slate-700/50 !bg-gradient-to-br !from-slate-900 !to-slate-800 !p-6 !text-white !shadow-xl md:!p-7 dark:!border-white/10 dark:!from-slate-900 dark:!to-indigo-950/20">
            <Zap size={180} className="pointer-events-none absolute right-0 top-0 z-0 rotate-12 text-white/[0.035]" fill="currentColor"/>
            <div className="relative z-10">
            {home.loading ? <DashboardSkeleton className="h-40 !bg-white/10"/> : home.error || !pointData ? <SectionFailure message={home.error || "Points data unavailable."} retry={() => void loadHome()}/> : <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="grid h-16 w-16 shrink-0 rotate-3 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-2xl font-black text-white shadow-lg shadow-teal-500/30">{Number(level?.level)}</div>
                  <div className="min-w-0"><p className="text-sm font-bold uppercase tracking-widest text-teal-400">Level {Number(level?.level)}</p><h2 className="text-2xl font-black text-white">{level?.name}</h2><p className="mt-0.5 text-xs font-medium text-slate-400">{Number(pointData.lifetime).toLocaleString()} lifetime XP</p></div>
                </div>
                <div className="shrink-0 text-right"><p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-400"><TrendingUp size={14}/>+{Number(pointData.this_month).toLocaleString()}</p><p className="mt-1.5 text-[10px] font-medium text-slate-500">{Number(pointData.last_month).toLocaleString()} last month</p></div>
              </div>
              <div className="mt-6 flex justify-end text-sm font-bold text-slate-300">{level?.next_at == null ? `${Number(pointData.lifetime).toLocaleString()} XP` : `${Number(pointData.lifetime).toLocaleString()} / ${Number(level.next_at).toLocaleString()} XP`}</div>
              <div className="mb-2 mt-2 h-4 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-inset ring-white/10"><div className="h-full rounded-full bg-gradient-to-r from-teal-400 via-emerald-400 to-teal-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]" style={{ width: `${Math.max(0, Math.min(100, Number(level?.progress_pct ?? 0)))}%` }}/></div>
              <p className="text-xs font-medium text-slate-400">{level?.points_to_next == null ? "Top level reached" : `${Number(level.points_to_next)} points to ${level.next_name}`}</p>
              <button type="button" onClick={() => setRulesOpen(true)} className="mt-6 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-all hover:bg-white/10 sm:w-auto"><Info size={16}/>How points work</button>
            </>}
            </div>
          </Card>

          <Card title="Achievements" className={`${cardClass} !shadow-lg !shadow-slate-900/5`}>
            {home.loading ? <DashboardSkeleton className="h-72"/> : home.error ? <SectionFailure message="Achievements unavailable." retry={() => void loadHome()}/> : <>
              {(Number(home.data?.streaks.attendance_days) > 0 || Number(home.data?.streaks.quizzes) > 0) && <div className="mb-5 flex items-center gap-4 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-400 p-4 text-white shadow-lg shadow-orange-500/30 sm:p-5"><Flame size={36} className="shrink-0 drop-shadow-[0_0_10px_rgba(255,255,255,0.65)]"/><div className="min-w-0"><p className="text-xl font-black tracking-tight">{Number(home.data?.streaks.attendance_days) > 0 ? `${Number(home.data?.streaks.attendance_days)}-Day Streak!` : `${Number(home.data?.streaks.quizzes)}-Quiz Streak!`}</p><p className="mt-0.5 text-sm font-medium text-white/90">You're on fire! Keep it up tomorrow.</p>{Number(home.data?.streaks.attendance_days) > 0 && Number(home.data?.streaks.quizzes) > 0 && <p className="mt-1 text-xs font-semibold text-white/80">Plus {Number(home.data?.streaks.quizzes)} quizzes in a row</p>}</div></div>}
              {latestBadge && <p className="mb-4 rounded-2xl bg-gradient-to-r from-teal-50 to-cyan-50 px-4 py-3 text-sm font-medium text-teal-800 ring-1 ring-teal-100">{latestBadge.name} · {latestBadge.earned_on ? dateDhaka(latestBadge.earned_on) : "New achievement"}</p>}
              {badges.length ? <div className="grid grid-cols-2 gap-4 md:grid-cols-3">{badges.map(badge => {
                const inProgress = !badge.earned && Number(badge.progress?.done ?? 0) > 0;
                const match = `${badge.key} ${badge.name}`.toLowerCase();
                const Icon = /perfect|score|streak/.test(match) ? Crown : /exam|ace/.test(match) ? Zap : /rise|growth|improv/.test(match) ? TrendingUp : /quiz|first/.test(match) ? Star : Award;
                const progressPercent = badge.progress ? Math.max(0, Math.min(100, Number(badge.progress.done) / Math.max(1, Number(badge.progress.of)) * 100)) : 0;
                return <article key={badge.key} className={`group relative min-w-0 overflow-hidden rounded-2xl border p-4 shadow-lg ring-1 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${badge.earned ? "border-teal-100 bg-gradient-to-br from-teal-50 via-white to-cyan-50 ring-teal-100/70 hover:border-teal-300 hover:shadow-teal-200/50 dark:border-teal-500/30 dark:from-teal-500/15 dark:via-slate-900 dark:to-slate-900" : inProgress ? "border-blue-100 bg-white ring-slate-100 hover:border-blue-300 hover:shadow-blue-100/70 dark:border-white/10 dark:bg-white/5" : "border-slate-100 bg-slate-50/50 ring-slate-100 hover:border-slate-200 hover:shadow-slate-200/50 dark:border-white/10 dark:bg-slate-900"}`}>
                  {badge.recent && <span className="absolute right-3 top-3 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700">New</span>}
                  <span className={`grid h-12 w-12 place-items-center rounded-full transition-transform duration-200 group-hover:scale-110 ${badge.earned ? "bg-gradient-to-br from-teal-500 to-cyan-500 text-white shadow-md shadow-teal-500/25" : inProgress ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-400 grayscale"}`}><Icon size={23}/></span>
                  <h3 className={`mt-3 break-words text-[15px] font-bold ${badge.earned ? "text-slate-900" : inProgress ? "text-slate-900" : "text-slate-500"}`}>{badge.name}</h3>
                  <p className={`mt-1 text-[11px] font-medium leading-relaxed ${badge.earned ? "text-slate-600" : "text-slate-500"}`}>{badge.description}</p>
                  {badge.earned ? <p className="mt-3 text-xs font-semibold text-teal-700">{badge.earned_on ? `Earned ${dateDhaka(badge.earned_on)}` : "Earned"}</p> : badge.progress ? <div className="mt-3"><div className="mb-1.5 flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Progress</span><span className="tabular-nums text-xs font-bold text-blue-700">{Number(badge.progress.done)} of {Number(badge.progress.of)}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full transition-all ${inProgress ? "bg-gradient-to-r from-blue-500 to-cyan-400" : "bg-slate-300"}`} style={{ width: `${progressPercent}%` }}/></div></div> : <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Locked</p>}
                </article>;
              })}</div> : <EmptyState title="No achievements yet" help="Keep learning to earn your first badge."/>}
              <div className="mt-5 rounded-2xl bg-slate-50 p-4"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-slate-900">Recent Scores</h3></div>{scores.length ? <div className="space-y-3">{scores.slice(0, 3).map((score, index) => <div key={`${score.title}-${index}`} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-100"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-900">{score.title}</p><span className="text-xs text-slate-400">{dateDhaka(score.finished_on)}</span></div><div className="mt-2 flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-400" style={{ width: `${Math.max(0, Math.min(100, Number(score.percent)))}%` }}/></div><span className="tabular-nums text-xs font-bold text-slate-700">{Number(score.percent)}%</span>{score.perfect && <Badge tone="neutral">Perfect</Badge>}</div>{!score.closed && <p className="mt-2 text-xs text-slate-500">Final after the quiz closes</p>}</div>)}</div> : <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-white/70 px-4 py-6 text-center"><Target size={25} className="text-slate-400"/><p className="text-sm font-medium text-slate-500">Complete a quiz or exam to see your stats here.</p></div>}</div>
              <Link to="/student/achievements" className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50">See all achievements <ChevronRight size={17}/></Link>
            </>}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-black text-slate-900">Batch rank this month</h2><p className="mt-0.5 text-sm font-semibold text-teal-600">{monthLabel}</p></div>
              <span className="animate-pulse rounded-full border border-red-100 bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-red-600">Resets every month</span>
            </div>
            {batches.length > 1 && <div className="mt-4"><Select label="Batch" value={activeBatchId} onChange={event => setBatchId(event.target.value)}>{batches.map(batch => <option key={batch.batch_id} value={batch.batch_id}>{batch.name}</option>)}</Select></div>}
            {home.loading ? <DashboardSkeleton className="mt-4 h-36"/> : home.error ? <SectionFailure message="Batch rank needs your student profile." retry={() => void loadHome()}/> : leaderboard.loading ? <DashboardSkeleton className="mt-4 h-36"/> : leaderboard.error ? <SectionFailure message={leaderboard.error} retry={() => void loadLeaderboard()}/> : ranks.length === 0 ? <EmptyState title="No quiz results yet this month"/> : <>
              <div className="mt-5 flex items-end justify-center gap-2 rounded-3xl border border-slate-100 bg-slate-50/80 px-2 pb-5 pt-8 shadow-inner dark:border-white/10 dark:bg-white/5 sm:gap-4 sm:px-5">
                {podium.map(row => {
                  const champion = row.place === 1;
                  const silver = row.place === 2;
                  const cardFinish = champion ? "border-yellow-200 bg-gradient-to-b from-yellow-50 via-amber-50 to-white shadow-lg shadow-yellow-200/60 dark:border-amber-500/30 dark:from-amber-500/15 dark:to-slate-900" : silver ? "border-slate-200 bg-gradient-to-b from-slate-100 to-white shadow-md shadow-slate-200/60 dark:border-slate-700 dark:from-slate-800 dark:to-slate-900" : "border-orange-200 bg-gradient-to-b from-orange-50 to-white shadow-md shadow-orange-200/50 dark:border-orange-500/30 dark:from-orange-500/15 dark:to-slate-900";
                  const avatarRing = champion ? "ring-4 ring-yellow-400 shadow-[0_0_20px_rgba(250,204,21,0.4)]" : silver ? "ring-4 ring-slate-300" : "ring-4 ring-orange-300";
                  const scoreColor = champion ? "from-yellow-600 to-amber-600" : silver ? "from-slate-500 to-slate-400" : "from-orange-600 to-amber-700";
                  return <article key={`${row.place}-${row.student_name}`} style={{ order: champion ? 2 : silver ? 1 : 3 }} className={`relative z-0 flex min-w-0 flex-1 max-w-[125px] flex-col items-center rounded-2xl border px-2 py-3 text-center transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${cardFinish} ${champion ? "z-10 -translate-y-4 scale-110" : ""} ${row.is_me ? "ring-2 ring-teal-400 ring-offset-2" : ""}`}>
                    <div className="relative mb-2"><div className={`grid h-10 w-10 place-items-center rounded-full bg-white text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:h-12 sm:w-12 ${avatarRing}`}>{initials(row.student_name)}</div>{champion && <Crown size={20} className="absolute -right-2 -top-3 text-yellow-500 drop-shadow-md" fill="currentColor"/>}</div>
                    <p className="w-full truncate text-xs font-bold text-slate-900 dark:text-white">{shortName(row.student_name)}</p>
                    <p className={`mt-1 text-[10px] font-black uppercase tracking-wider ${champion ? "text-yellow-700" : silver ? "text-slate-500" : "text-orange-700"}`}>#{row.place}</p>
                    <p className={`mt-1 bg-gradient-to-r ${scoreColor} bg-clip-text text-transparent ${champion ? "text-2xl font-black" : "text-lg font-extrabold"}`}>{Number(row.avg_percent).toFixed(1)}%</p>
                    <span className="mt-2 rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500">{Number(row.quizzes_taken)}/{Number(row.quizzes_total)} quizzes</span>
                  </article>;
                })}
              </div>
              {ownRank ? <><p className="mt-5 text-sm font-semibold text-slate-900">You are #{Number(ownRank.place)} · {Number(ownRank.avg_percent).toFixed(1)}% · {Number(ownRank.quizzes_taken)}/{Number(ownRank.quizzes_total)} quizzes</p>{gapMessage() && <p className="mt-1 text-xs text-slate-500">{gapMessage()}</p>}</> : <Link to="/student/quizzes" className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 p-4 text-sm font-bold text-white shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg"><span>Take a quiz to join this month&apos;s board</span><ChevronRight size={20} className="shrink-0"/></Link>}
            </>}
            <Link to="/student/leaderboard" className="mx-auto mt-4 flex min-h-11 items-center justify-center gap-1 text-sm font-bold text-slate-500 transition-colors hover:text-teal-600">Full leaderboard <ChevronRight size={16}/></Link>
          </Card>

          <Card title="Latest notice" className={cardClass}>
            {notice.loading ? <DashboardSkeleton className="h-28"/> : notice.error ? <SectionFailure message={notice.error} retry={() => void loadNotice()}/> : !notice.data ? <EmptyState title="No notices yet"/> : <><div className="flex flex-wrap items-start justify-between gap-2">{notice.data.is_pinned && <Badge tone="neutral">Pinned</Badge>}<span className="text-xs text-slate-400">{dateDhaka(notice.data.created_at)}</span></div><h3 className="mt-2 font-semibold text-slate-900">{notice.data.title}</h3><p className="mt-2 line-clamp-2 whitespace-pre-line text-sm text-slate-500">{notice.data.body}</p><Link to="/student/notices" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-teal-700">All notices <ChevronRight size={16}/></Link></>}
          </Card>
        </aside>
      </div>
    </div>

    <Modal open={rulesOpen} onOpenChange={setRulesOpen} title="How points work" description="Points are recorded by the learning activity system.">
      <PointsGuide currentLevel={level?.level} />
    </Modal>
  </main>;
}
