import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Award, Check, Flame } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/design-system";
import PointsGuide from "@/components/student/PointsGuide";
import { supabase } from "@/lib/supabase";

type BadgeItem = {
  key: string;
  name: string;
  description: string;
  earned: boolean;
  earned_on: string | null;
  recent: boolean;
  progress: { done: number; of: number } | null;
};
type PointsBreakdown = { quiz: number; exam: number; attendance: number; perfect_weeks: number; total: number };
type AchievementsData = {
  points: {
    lifetime: number;
    this_month: number;
    last_month: number;
    breakdown_lifetime: PointsBreakdown;
    breakdown_month: PointsBreakdown;
    level: {
      level: number;
      name: string;
      progress_pct: number;
      points_to_next: number | null;
      next_name: string | null;
    };
  };
  streaks: { attendance_days: number; quizzes: number };
  badges: BadgeItem[];
};

const formatDate = (value: string) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" });
const errorMessage = (error: unknown) => error instanceof Error ? error.message : typeof error === "object" && error !== null && "message" in error ? String(error.message) : "Could not load achievements.";

export default function StudentAchievements() {
  const { user, profile, loading: authLoading } = useAuth();
  const [data, setData] = useState<AchievementsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: response, error: rpcError } = await supabase.rpc("student_home");
      if (rpcError) throw rpcError;
      setData(response as AchievementsData);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (profile?.role === "student") void load();
  }, [profile?.role, load]);

  if (authLoading) return <main className="mx-auto max-w-5xl space-y-4 px-4 py-5"><Skeleton className="h-36"/><Skeleton className="h-64"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;

  const points = data?.points;
  const level = points?.level;
  const badges = [...(data?.badges ?? [])].sort((a, b) => Number(b.earned) - Number(a.earned));
  const categories: { key: keyof Omit<PointsBreakdown, "total">; label: string }[] = [
    { key: "quiz", label: "Quiz" },
    { key: "exam", label: "Exam" },
    { key: "attendance", label: "Attendance" },
    { key: "perfect_weeks", label: "Perfect weeks" },
  ];

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 pb-24 md:px-6 md:py-8">
      <header>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Achievements</h1>
      </header>

      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 text-sm text-[var(--text-secondary)]"><span>{error}</span><Button variant="secondary" onClick={() => void load()}>Retry</Button></div>}

      <Card title="Your level">
        {loading ? <Skeleton className="h-32"/> : error || !data ? <EmptyState title="Level data unavailable" help="Retry to load your achievements."/> : <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-lg font-semibold">Level {Number(level?.level)} · {level?.name}</p><p className="mt-1 tabular-nums text-2xl font-semibold">{Number(points?.lifetime ?? 0).toLocaleString()} points</p></div>
            <div className="flex flex-wrap gap-2">{Number(data.streaks.attendance_days) > 0 && <Badge tone="neutral"><Flame size={14} className="mr-1"/>{Number(data.streaks.attendance_days)}-day attendance streak</Badge>}{Number(data.streaks.quizzes) > 0 && <Badge tone="neutral"><Flame size={14} className="mr-1"/>{Number(data.streaks.quizzes)} quiz in a row</Badge>}</div>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full bg-[var(--accent-600)]" style={{ width: `${Math.max(0, Math.min(100, Number(level?.progress_pct ?? 0)))}%` }}/></div>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{level?.points_to_next == null ? "Top level reached" : `${Number(level.points_to_next)} points to ${level.next_name}`}</p>
        </>}
      </Card>

      <Card title="Badges">
        {loading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(item => <Skeleton key={item} className="h-32"/>)}</div> : error ? <EmptyState title="Badges unavailable" help="Retry to load your achievements."/> : badges.length === 0 ? <EmptyState title="No badges yet" help="Your badges will appear here as you make progress."/> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{badges.map(item => <article key={item.key} className={`relative min-w-0 rounded-xl border p-4 ${item.earned ? "border-[var(--accent-100)] bg-[var(--accent-50)]" : "border-[var(--border)] bg-[var(--surface-subtle)] opacity-75"}`}><Award size={20} className={item.earned ? "text-[var(--accent-700)]" : "text-[var(--text-muted)]"}/>{item.recent && <span className="absolute right-3 top-3 rounded-full bg-[var(--accent-100)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-700)]">New</span>}<h2 className="mt-3 break-words text-sm font-semibold">{item.name}</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">{item.description}</p><p className="mt-3 text-xs font-medium text-[var(--text-muted)]">{item.earned ? item.earned_on ? `Earned ${formatDate(item.earned_on)}` : "Earned" : item.progress ? `${Number(item.progress.done)} of ${Number(item.progress.of)}` : "Locked"}</p></article>)}</div>}
      </Card>

      <Card title="Points this month versus all time">
        {loading ? <Skeleton className="h-64"/> : error || !points ? <EmptyState title="Points unavailable" help="Retry to load your achievements."/> : <>
          <div className="mb-4 flex justify-between text-xs text-[var(--text-muted)]"><span>Points this month</span><span>All time</span></div>
          <div className="space-y-5">{categories.map(category => {
            const monthly = Number(points.breakdown_month[category.key] ?? 0);
            const lifetime = Number(points.breakdown_lifetime[category.key] ?? 0);
            const maximum = Math.max(monthly, lifetime, 1);
            return <div key={category.key}>
              <div className="mb-2 flex items-center justify-between gap-3"><h3 className="text-sm font-medium">{category.label}</h3><p className="tabular-nums text-xs text-[var(--text-secondary)]">{monthly.toLocaleString()} this month · {lifetime.toLocaleString()} all time</p></div>
              <div className="space-y-1.5"><div className="h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full bg-[var(--accent-300)]" style={{ width: `${monthly / maximum * 100}%` }}/></div><div className="h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full bg-[var(--accent-600)]" style={{ width: `${lifetime / maximum * 100}%` }}/></div></div>
            </div>;
          })}</div>
          <div className="mt-5 flex flex-wrap justify-between gap-3 border-t border-[var(--border)] pt-4 text-sm"><p>Month total: <strong className="tabular-nums">{Number(points.breakdown_month.total).toLocaleString()}</strong></p><p>All-time total: <strong className="tabular-nums">{Number(points.breakdown_lifetime.total).toLocaleString()}</strong></p></div>
          <p className="mt-3 text-xs text-[var(--text-muted)]">Points from quizzes are counted after the quiz closes</p>
        </>}
      </Card>

      <Card title="Levels">
        {loading ? <Skeleton className="h-72"/> : error || !level ? <EmptyState title="Levels unavailable" help="Retry to load your achievements."/> : <PointsGuide currentLevel={Number(level.level)} order="levels-first" showRules={false}/>}
      </Card>

      <Card title="How to earn points">
        {loading ? <Skeleton className="h-44"/> : error ? <EmptyState title="Point rules unavailable" help="Retry to load your achievements."/> : <PointsGuide showLevels={false}/>}
      </Card>
    </main>
  );
}
