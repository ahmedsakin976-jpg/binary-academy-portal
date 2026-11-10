import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Award, Check, ChevronRight, Flame, Info } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, Modal, Select, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import { todayInDhaka } from "@/lib/dhakaDate";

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

const levels = [["Starter", 0], ["Explorer", 100], ["Learner", 250], ["Achiever", 500], ["Scholar", 850], ["Expert", 1300], ["Master", 1900], ["Legend", 2600]] as const;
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
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 text-sm text-[var(--text-secondary)]"><span>{message}</span><Button variant="secondary" onClick={retry}>Retry</Button></div>;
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
function relativeAdded(value: string, now: number) {
  const days = Math.max(0, Math.floor((now - new Date(value).getTime()) / 86400000));
  return days < 1 ? "Added today" : `Added ${days} day${days === 1 ? "" : "s"} ago`;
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
  const [now, setNow] = useState(Date.now());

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

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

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
      const underSixHours = !upcoming && new Date(item.closes_at).getTime() - now < 21600000;
      const opens = new Date(item.opens_at).toLocaleDateString("en-US", { timeZone: "Asia/Dhaka", weekday: "short", hour: "numeric", minute: "2-digit" });
      return <article key={`quiz-${item.quiz_id}-${index}`} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] p-4"><div className="min-w-0"><p className={`text-xs font-semibold ${underSixHours ? "text-[var(--status-warning-text)]" : "text-[var(--text-secondary)]"}`}>{upcoming ? `Opens ${opens}` : countdown(item.closes_at, now)}</p><h3 className="mt-1 break-words font-semibold">{item.title}</h3><p className="mt-1 text-xs text-[var(--text-muted)]">{item.batch}</p></div><Link to={upcoming ? "/student/quizzes" : "/student/quizzes"} className="ds-button ds-button-primary shrink-0">{upcoming ? "View" : item.state === "in_progress" ? "Resume quiz" : "Start quiz"}</Link></article>;
    }
    if (item.type === "payment_rejected") return <article key={`payment-${index}`} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--status-warning-text)]/25 bg-[var(--status-warning-bg)] p-4"><p className="min-w-0 flex-1 text-sm text-[var(--text-primary)]">A payment of {money(Number(item.amount))} was not accepted. {item.note}</p><Link to="/student/fees" className="ds-button ds-button-secondary shrink-0">Submit again</Link></article>;
    if (item.type === "result") return <article key={`result-${index}`} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] p-4"><div><p className="text-xs font-medium text-[var(--text-secondary)]">New result</p><h3 className="mt-1 font-semibold">{item.title}, {Number(item.percent)}%</h3><p className="mt-1 text-xs text-[var(--text-muted)]">{dateDhaka(item.exam_date)}</p></div><Link to="/student/results" className="ds-button ds-button-secondary shrink-0">View result</Link></article>;
    return <article key={`material-${index}`} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] p-4"><div className="min-w-0"><p className="text-xs font-medium text-[var(--text-secondary)]">New material: {item.title}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{relativeAdded(item.created_at, now)} · {item.batch}</p></div><Link to="/student/materials" className="ds-button ds-button-secondary shrink-0">Open</Link></article>;
  };

  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 md:px-6 md:py-8">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[var(--accent-100)] text-lg font-semibold text-[var(--accent-700)]">{student ? initials(student.name) : "S"}</div>
        <div className="min-w-0"><h1 className="text-xl font-semibold text-[var(--text-primary)]">{greeting()}, {firstName}</h1><p className="text-xs text-[var(--text-muted)]">{student?.code ?? ""}</p>{firstBatch && <p className="mt-1 inline-flex max-w-full rounded-full bg-[var(--accent-50)] px-2.5 py-1 text-xs font-medium text-[var(--accent-700)]">{firstBatch.name} · {branchNames[firstBatch.branch] ?? firstBatch.branch}</p>}</div>
      </div>
      <Button variant="ghost" onClick={() => void loadHome()}><span className="inline-flex items-center gap-2"><ChevronRight size={16} className="rotate-180"/>Refresh</span></Button>
    </header>

    <div className="grid gap-5 lg:grid-cols-[1.35fr_.95fr] lg:items-start">
      <div className="space-y-5">
        <Card title="Next up">
          {home.loading ? <DashboardSkeleton className="h-32"/> : home.error ? <SectionFailure message="Could not load your upcoming activity." retry={() => void loadHome()}/> : visibleNext.length === 0 ? <EmptyState title="You are all caught up" help="Check your quizzes and class materials for what comes next." icon={Check}/> : <div className="space-y-3">{visibleNext.map(renderNextItem)}{nextItems.length > 3 && <Button variant="ghost" onClick={() => setShowMore(value => !value)}>{showMore ? "Show less" : `Show more (${nextItems.length - 3})`}</Button>}</div>}
        </Card>

        <Card title="My progress">
          {home.loading ? <DashboardSkeleton className="h-72"/> : home.error || !indexData ? <SectionFailure message={home.error || "Progress data unavailable."} retry={() => void loadHome()}/> : !indexData.enough_data ? <div className="space-y-5"><div><Badge tone="neutral">Getting started</Badge><p className="mt-3 text-sm text-[var(--text-secondary)]">Complete these first steps to build your Student Index.</p></div><ul className="space-y-3">{pendingBadges.map(([label, points]) => <li key={label} className="flex items-center gap-3 text-sm"><span className={`grid h-6 w-6 place-items-center rounded-full ${Number(points) > 0 ? "bg-[var(--accent-100)] text-[var(--accent-700)]" : "bg-[var(--surface-subtle)] text-[var(--text-muted)]"}`}>{Number(points) > 0 ? <Check size={15}/> : null}</span>{label}</li>)}</ul><p className="text-xs text-[var(--text-muted)]">{focusTip}</p></div> : <>
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="tabular-nums text-4xl font-semibold tracking-tight">{indexData.index == null ? "—" : Number(indexData.index).toFixed(1)}<span className="ml-2 text-base font-medium text-[var(--text-muted)]">/ 100</span></p><p className="mt-1 text-sm text-[var(--text-secondary)]">{trendLine}</p></div><Badge tone={indexData.band === "strong" ? "success" : indexData.band === "on_track" ? "neutral" : "warning"}>{bandName}</Badge></div>
            <div className="mt-4 h-20" aria-label="Student Index history">
              {history.loading ? <DashboardSkeleton className="h-20"/> : history.error ? <SectionFailure message="Index history unavailable." retry={() => void loadHistory()}/> : <ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs><linearGradient id="indexFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent-600)" stopOpacity={0.2}/><stop offset="100%" stopColor="var(--accent-600)" stopOpacity={0}/></linearGradient></defs><XAxis dataKey="week" hide/><Tooltip formatter={(value: number) => [`${Number(value).toFixed(1)}`, "Index"]}/><Area type="monotone" dataKey="score" stroke="var(--accent-600)" fill="url(#indexFill)" strokeWidth={2} connectNulls={false} dot={false}/></AreaChart></ResponsiveContainer>}
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">{([ ["Exams", indexData.exam], ["Quizzes", indexData.quiz], ["Attendance", indexData.attendance], ["Consistency", indexData.consistency] ] as [string, number | null][]).map(([label, value]) => <div key={label}><div className="mb-1 flex justify-between text-xs"><span className="text-[var(--text-secondary)]">{label}</span><span className="tabular-nums font-medium">{value == null ? "No data yet" : `${Number(value).toFixed(0)}%`}</span></div>{value != null && <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full bg-[var(--accent-600)]" style={{ width: `${Math.max(0, Math.min(100, Number(value)))}%` }}/></div>}</div>)}</div>
            <p className="mt-4 text-sm text-[var(--text-secondary)]">{focusTip}</p><p className="mt-2 text-xs text-[var(--text-muted)]">Based on {Number(indexData.exam_count)} exams, {Number(indexData.quiz_taken)} quizzes and {Number(indexData.attendance_days)} class days</p>
          </>}</Card>

        <Card title="Points and level">
          {home.loading ? <DashboardSkeleton className="h-40"/> : home.error || !pointData ? <SectionFailure message={home.error || "Points data unavailable."} retry={() => void loadHome()}/> : <><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">Level {Number(level?.level)} · {level?.name}</p><p className="mt-1 text-sm text-[var(--text-secondary)]">{Number(pointData.lifetime).toLocaleString()} points</p></div><div className="text-right"><p className="font-medium text-[var(--accent-700)]">+{Number(pointData.this_month).toLocaleString()} this month</p><p className="text-xs text-[var(--text-muted)]">{Number(pointData.last_month).toLocaleString()} last month</p></div></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full bg-[var(--accent-600)]" style={{ width: `${Math.max(0, Math.min(100, Number(level?.progress_pct ?? 0)))}%` }}/></div><p className="mt-2 text-sm text-[var(--text-secondary)]">{level?.points_to_next == null ? "Top level reached" : `${Number(level.points_to_next)} points to ${level.next_name}`}</p><button type="button" onClick={() => setRulesOpen(true)} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--accent-700)]"><Info size={16}/>How points work</button></>}</Card>

        <Card title="Achievements">
          {home.loading ? <DashboardSkeleton className="h-72"/> : home.error ? <SectionFailure message="Achievements unavailable." retry={() => void loadHome()}/> : <>
            {latestBadge && <p className="mb-4 rounded-lg bg-[var(--accent-50)] px-3 py-2 text-sm text-[var(--accent-700)]">{latestBadge.name} · {latestBadge.earned_on ? dateDhaka(latestBadge.earned_on) : "New achievement"}</p>}
            <div className="mb-4 flex flex-wrap gap-2">{Number(home.data?.streaks.attendance_days) > 0 && <Badge tone="neutral"><Flame size={14} className="mr-1"/>{Number(home.data?.streaks.attendance_days)}-day attendance streak</Badge>}{Number(home.data?.streaks.quizzes) > 0 && <Badge tone="neutral"><Flame size={14} className="mr-1"/>{Number(home.data?.streaks.quizzes)} quiz in a row</Badge>}</div>
            {badges.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{badges.map(badge => <article key={badge.key} className={`relative rounded-xl border p-3 ${badge.earned ? "border-[var(--accent-100)] bg-[var(--accent-50)]" : "border-[var(--border)] opacity-70"}`}><Award size={18} className={badge.earned ? "text-[var(--accent-700)]" : "text-[var(--text-muted)]"}/>{badge.recent && <span className="absolute right-2 top-2 rounded-full bg-[var(--accent-100)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-700)]">New</span>}<p className="mt-2 text-sm font-semibold">{badge.name}</p><p className="mt-1 text-xs text-[var(--text-secondary)]">{badge.earned ? badge.description : badge.progress ? `${Number(badge.progress.done)} of ${Number(badge.progress.of)} ${badge.description}` : badge.description}</p></article>)}</div> : <EmptyState title="No achievements yet" help="Keep learning to earn your first badge."/>}
            <div className="mt-5"><div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">Recent scores</h3><Link className="text-xs font-medium text-[var(--accent-700)]" to="/student/achievements">See all</Link></div>{scores.length ? <div className="space-y-3">{scores.slice(0, 3).map((score, index) => <div key={`${score.title}-${index}`} className="rounded-lg border border-[var(--border)] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{score.title}</p><span className="text-xs text-[var(--text-muted)]">{dateDhaka(score.finished_on)}</span></div><div className="mt-2 flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full bg-[var(--accent-600)]" style={{ width: `${Math.max(0, Math.min(100, Number(score.percent)))}%` }}/></div><span className="tabular-nums text-xs font-medium">{Number(score.percent)}%</span>{score.perfect && <Badge tone="info">Perfect</Badge>}</div>{!score.closed && <p className="mt-2 text-xs text-[var(--text-muted)]">Final after the quiz closes</p>}</div>)}</div> : <p className="text-sm text-[var(--text-muted)]">No recent scores yet.</p>}</div>
            <Link to="/student/achievements" className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[var(--accent-700)]">See all achievements <ChevronRight size={16}/></Link>
          </>}
        </Card>
      </div>

      <aside className="space-y-5">
        <Card title={`Batch rank this month · ${monthLabel}`}>
          <p className="-mt-2 mb-4 text-xs text-[var(--text-muted)]">Resets every month</p>
          {batches.length > 1 && <Select label="Batch" value={activeBatchId} onChange={event => setBatchId(event.target.value)}>{batches.map(batch => <option key={batch.batch_id} value={batch.batch_id}>{batch.name}</option>)}</Select>}
          {home.loading ? <DashboardSkeleton className="mt-3 h-36"/> : home.error ? <SectionFailure message="Batch rank needs your student profile." retry={() => void loadHome()}/> : leaderboard.loading ? <DashboardSkeleton className="mt-3 h-36"/> : leaderboard.error ? <SectionFailure message={leaderboard.error} retry={() => void loadLeaderboard()}/> : ranks.length === 0 ? <EmptyState title="No quiz results yet this month"/> : <>
            <div className="mt-3 grid grid-cols-3 gap-2">{podium.map(row => <article key={`${row.place}-${row.student_name}`} className={`rounded-xl border p-3 text-center ${row.is_me ? "border-[var(--accent-600)] bg-[var(--accent-50)]" : "border-[var(--border)]"}`}><div className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-[var(--accent-100)] text-xs font-semibold text-[var(--accent-700)]">{initials(row.student_name)}</div><p className="mt-2 truncate text-xs font-semibold">{shortName(row.student_name)}</p><p className="mt-1 text-xs text-[var(--text-muted)]">#{row.place}</p><p className="mt-1 tabular-nums text-sm font-semibold">{Number(row.avg_percent).toFixed(1)}%</p><p className="text-[10px] text-[var(--text-muted)]">{Number(row.quizzes_taken)}/{Number(row.quizzes_total)} quizzes</p></article>)}</div>
            {ownRank ? <><p className="mt-4 text-sm font-semibold">You are #{Number(ownRank.place)} · {Number(ownRank.avg_percent).toFixed(1)}% · {Number(ownRank.quizzes_taken)}/{Number(ownRank.quizzes_total)} quizzes</p>{gapMessage() && <p className="mt-1 text-xs text-[var(--text-muted)]">{gapMessage()}</p>}</> : <p className="mt-4 text-sm text-[var(--text-secondary)]">Take a quiz to join this month&apos;s board · <Link to="/student/quizzes" className="font-medium text-[var(--accent-700)]">View quizzes</Link></p>}
          </>}
          <Link to="/student/leaderboard" className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[var(--accent-700)]">Full leaderboard <ChevronRight size={16}/></Link>
        </Card>

        <Card title="Latest notice">
          {notice.loading ? <DashboardSkeleton className="h-28"/> : notice.error ? <SectionFailure message={notice.error} retry={() => void loadNotice()}/> : !notice.data ? <EmptyState title="No notices yet"/> : <><div className="flex flex-wrap items-start justify-between gap-2">{notice.data.is_pinned && <Badge tone="info">Pinned</Badge>}<span className="text-xs text-[var(--text-muted)]">{dateDhaka(notice.data.created_at)}</span></div><h3 className="mt-2 font-semibold">{notice.data.title}</h3><p className="mt-2 line-clamp-2 whitespace-pre-line text-sm text-[var(--text-secondary)]">{notice.data.body}</p><Link to="/student/notices" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[var(--accent-700)]">All notices <ChevronRight size={16}/></Link></>}
        </Card>

        <Card title="Fees" className="text-sm">
          {home.loading ? <DashboardSkeleton className="h-28"/> : home.error || !feeData ? <SectionFailure message={home.error || "Fee summary unavailable."} retry={() => void loadHome()}/> : <><div className="h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full bg-[var(--accent-600)]" style={{ width: `${feeData.payable > 0 ? Math.max(0, Math.min(100, Number(feeData.paid) / Number(feeData.payable) * 100)) : 0}%` }}/></div><p className="mt-2 text-sm text-[var(--text-secondary)]">{money(Number(feeData.paid))} of {money(Number(feeData.payable))} paid</p>{Number(feeData.due) === 0 ? <p className="mt-2 inline-flex items-center gap-1 font-medium text-[var(--accent-700)]"><Check size={16}/>All fees paid</p> : <p className="mt-2 font-medium">{money(Number(feeData.due))} remaining</p>}{Number(feeData.pending_count) > 0 && <p className="mt-2 text-xs text-[var(--text-muted)]">{money(Number(feeData.pending_amount))} waiting for approval</p>}<Link to="/student/fees" className="ds-button ds-button-secondary mt-3">View fees</Link></>}
        </Card>
      </aside>
    </div>

    <Modal open={rulesOpen} onOpenChange={setRulesOpen} title="How points work" description="Points are recorded by the learning activity system.">
      <div className="space-y-4 py-2 text-sm text-[var(--text-secondary)]"><section><h3 className="font-semibold text-[var(--text-primary)]">Earning points</h3><ul className="mt-2 space-y-2"><li>Quiz: 10 for taking it, up to 20 for your score, 10 for a perfect score (counted after the quiz closes).</li><li>Exam: 10 for sitting it, up to 30 for your score.</li><li>Attendance: present 2, late 1.</li><li>Perfect week: 5 for a finished week with at least 2 class days and no absence.</li></ul></section><section><h3 className="font-semibold text-[var(--text-primary)]">Levels</h3><ol className="mt-2 grid grid-cols-2 gap-2">{levels.map(([name, threshold]) => <li key={name} className="rounded-lg bg-[var(--surface-subtle)] px-3 py-2">{name} · {threshold.toLocaleString()} points</li>)}</ol></section></div>
    </Modal>
  </main>;
}
