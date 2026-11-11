import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Award, Check, Flame, Trophy, Target, Zap, Lock } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, EmptyState, Skeleton } from "@/components/design-system";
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

const formatDate = (value: string) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric" });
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

  if (authLoading) return <main className="mx-auto max-w-5xl space-y-4 px-4 py-5"><Skeleton className="h-48 rounded-[2rem]"/><Skeleton className="h-64 rounded-[2rem]"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;

  const points = data?.points;
  const level = points?.level;
  const badges = [...(data?.badges ?? [])].sort((a, b) => Number(b.earned) - Number(a.earned));
  const categories: { key: keyof Omit<PointsBreakdown, "total">; label: string; icon: React.ReactNode }[] = [
    { key: "quiz", label: "Quizzes", icon: <Target size={16} /> },
    { key: "exam", label: "Exams", icon: <Award size={16} /> },
    { key: "attendance", label: "Attendance", icon: <Check size={16} /> },
    { key: "perfect_weeks", label: "Perfect Weeks", icon: <Zap size={16} /> },
  ];

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-24 md:px-8 md:py-10 min-h-screen bg-slate-50/50">
      
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-600 shadow-sm"><span>{error}</span><Button variant="secondary" onClick={() => void load()}>Retry</Button></div>}

      {/* 1. The Premium Hero Level Card */}
      <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 p-6 sm:p-10 text-white shadow-2xl border border-slate-700">
        {/* Glow Effects */}
        <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-teal-500/20 blur-[80px]" />
        <div className="absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-emerald-500/10 blur-[100px]" />

        {loading ? <Skeleton className="h-40 w-full bg-slate-800/50" /> : !data ? <EmptyState title="Level data unavailable" help="Retry to load your achievements."/> : (
          <div className="relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
              
              {/* Level & Points Info */}
              <div className="flex items-center gap-5 sm:gap-8">
                <div className="relative flex h-20 w-20 sm:h-28 sm:w-28 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-teal-400 to-emerald-500 p-1 shadow-[0_0_30px_rgba(52,211,153,0.3)]">
                  <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-slate-900">
                    <span className="text-xs sm:text-sm font-bold text-teal-400 uppercase tracking-widest">Level</span>
                    <span className="text-2xl sm:text-4xl font-black text-white">{Number(level?.level)}</span>
                  </div>
                  {/* Pulse Ring */}
                  <div className="absolute inset-0 -z-10 rounded-full bg-teal-500/30 animate-ping" style={{ animationDuration: '3s' }} />
                </div>
                
                <div className="flex flex-col">
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">{level?.name}</h2>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-3xl sm:text-5xl font-black bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">{Number(points?.lifetime ?? 0).toLocaleString()}</span>
                    <span className="text-sm font-bold text-slate-400 uppercase tracking-wider">Total XP</span>
                  </div>
                </div>
              </div>

              {/* Streaks (Floating Pills) */}
              <div className="flex flex-row sm:flex-col flex-wrap gap-3">
                {Number(data.streaks.attendance_days) > 0 && (
                  <div className="flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-4 py-2 text-sm font-bold text-orange-400 backdrop-blur-md shadow-[0_0_15px_rgba(249,115,22,0.15)]">
                    <Flame size={18} className="fill-orange-400" />
                    {Number(data.streaks.attendance_days)} Day Streak
                  </div>
                )}
                {Number(data.streaks.quizzes) > 0 && (
                  <div className="flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-sm font-bold text-blue-400 backdrop-blur-md shadow-[0_0_15px_rgba(59,130,246,0.15)]">
                    <Target size={18} />
                    {Number(data.streaks.quizzes)} Quizzes in a row
                  </div>
                )}
              </div>
            </div>

            {/* Thick Metallic Progress Bar */}
            <div className="mt-10 sm:mt-12">
              <div className="flex justify-between text-xs sm:text-sm font-bold text-slate-400 mb-3">
                <span>Progress to {level?.next_name || 'Max'}</span>
                <span>{level?.points_to_next == null ? "MAX LEVEL" : `${Number(level.points_to_next)} XP remaining`}</span>
              </div>
              <div className="h-4 sm:h-5 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700/50 shadow-inner">
                <div 
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.5)] transition-all duration-1000 ease-out relative overflow-hidden" 
                  style={{ width: `${Math.max(0, Math.min(100, Number(level?.progress_pct ?? 0)))}%` }}
                >
                   {/* Shimmer effect inside the bar */}
                   <div className="absolute inset-0 w-full bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-[shimmer_2s_infinite]" />
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. The Trophy Cabinet (Badges) */}
      <section className="rounded-[2rem] bg-white p-6 sm:p-8 shadow-sm border border-slate-100">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <Trophy size={20} fill="currentColor" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Trophy Cabinet</h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{[0, 1, 2, 3, 4, 5].map(item => <Skeleton key={item} className="h-40 rounded-2xl"/>)}</div>
        ) : error ? (
          <EmptyState title="Badges unavailable" help="Retry to load your achievements."/>
        ) : badges.length === 0 ? (
          <EmptyState title="No badges yet" help="Your badges will appear here as you make progress."/>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {badges.map(item => (
              <article key={item.key} className={`relative flex flex-col items-center text-center rounded-2xl p-5 transition-all ${item.earned ? "bg-gradient-to-b from-amber-50 to-orange-50/30 border border-amber-200 shadow-sm hover:-translate-y-1 hover:shadow-md" : "bg-slate-50 border border-slate-100 opacity-60 grayscale hover:grayscale-0"}`}>
                
                {item.recent && (
                  <span className="absolute -top-2 -right-2 flex items-center justify-center rounded-full bg-red-500 text-white px-2 py-1 text-[9px] font-black uppercase tracking-widest shadow-md animate-bounce">New</span>
                )}
                
                <div className={`flex h-16 w-16 items-center justify-center rounded-full shadow-inner mb-3 ${item.earned ? "bg-amber-100" : "bg-slate-200"}`}>
                   {item.earned ? <Award size={32} className="text-amber-500 fill-amber-400 drop-shadow-sm" /> : <Lock size={24} className="text-slate-400" />}
                </div>
                
                <h3 className="break-words text-sm font-bold text-slate-900 leading-tight">{item.name}</h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{item.description}</p>
                
                <div className="mt-auto pt-4 w-full">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${item.earned ? "text-amber-600" : "text-slate-400"}`}>
                    {item.earned ? (item.earned_on ? `Earned ${formatDate(item.earned_on)}` : "Earned") : (item.progress ? `${Number(item.progress.done)} / ${Number(item.progress.of)}` : "Locked")}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* 3. Stats Comparison (Monthly vs Lifetime) */}
        <section className="rounded-[2rem] bg-white/80 backdrop-blur-md p-6 sm:p-8 shadow-sm border border-slate-200">
          <h2 className="text-xl font-bold text-slate-900 mb-6">XP Breakdown</h2>
          
          {loading ? <Skeleton className="h-64 rounded-2xl"/> : error || !points ? <EmptyState title="Points unavailable" help="Retry to load your achievements."/> : (
            <>
              <div className="space-y-6">
                {categories.map(category => {
                  const monthly = Number(points.breakdown_month[category.key] ?? 0);
                  const lifetime = Number(points.breakdown_lifetime[category.key] ?? 0);
                  const maximum = Math.max(monthly, lifetime, 1);
                  
                  return (
                    <div key={category.key} className="space-y-3">
                      <div className="flex items-center gap-2 text-slate-700 font-bold text-sm">
                        {category.icon} {category.label}
                      </div>
                      
                      <div className="space-y-2 pl-6">
                        {/* Monthly Bar */}
                        <div className="flex items-center gap-3">
                          <span className="w-16 shrink-0 text-[10px] font-bold uppercase tracking-wider text-teal-600">This Month</span>
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.4)] transition-all" style={{ width: `${(monthly / maximum) * 100}%` }} />
                          </div>
                          <span className="w-12 shrink-0 text-right text-xs font-black text-slate-700">{monthly.toLocaleString()}</span>
                        </div>
                        
                        {/* Lifetime Bar */}
                        <div className="flex items-center gap-3">
                          <span className="w-16 shrink-0 text-[10px] font-bold uppercase tracking-wider text-indigo-500">All Time</span>
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-indigo-400 transition-all" style={{ width: `${(lifetime / maximum) * 100}%` }} />
                          </div>
                          <span className="w-12 shrink-0 text-right text-xs font-black text-slate-700">{lifetime.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 rounded-2xl bg-slate-50 p-4 border border-slate-100 flex flex-wrap justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Month Total</span>
                  <span className="text-xl font-black text-teal-600">{Number(points.breakdown_month.total).toLocaleString()} XP</span>
                </div>
                <div className="flex flex-col text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">All-Time Total</span>
                  <span className="text-xl font-black text-indigo-600">{Number(points.breakdown_lifetime.total).toLocaleString()} XP</span>
                </div>
              </div>
              <p className="mt-4 text-center text-[10px] font-medium uppercase tracking-wider text-slate-400">Note: XP from quizzes is applied after the quiz closes.</p>
            </>
          )}
        </section>

        {/* 4. Points Guide Integrations */}
        <div className="space-y-6">
          <section className="rounded-[2rem] bg-white p-6 sm:p-8 shadow-sm border border-slate-100">
            {loading ? <Skeleton className="h-48 rounded-2xl"/> : error || !level ? <EmptyState title="Levels unavailable" /> : (
              <PointsGuide currentLevel={Number(level.level)} order="levels-first" showRules={false} />
            )}
          </section>
          
          <section className="rounded-[2rem] bg-white p-6 sm:p-8 shadow-sm border border-slate-100">
            {loading ? <Skeleton className="h-48 rounded-2xl"/> : error ? <EmptyState title="Point rules unavailable" /> : (
              <PointsGuide showLevels={false} />
            )}
          </section>
        </div>

      </div>
    </main>
  );
}