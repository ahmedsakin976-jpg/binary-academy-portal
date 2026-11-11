import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Crown } from "lucide-react";
import { Badge, Button, EmptyState, PageHeader, Select, Skeleton } from "@/components/design-system";
import { useAuth } from "@/auth/AuthContext";
import { monthTitle, shiftMonth, todayInDhaka } from "@/lib/dhakaDate";
import { useStudentPortal } from "@/student/StudentPortal";
import { supabase } from "@/lib/supabase";

type Batch = { id: string; name: string };
type EnrollmentBatch = { batches: Batch | Batch[] | null };
type LeaderboardRow = { place: number; student_name: string; avg_percent: number; quizzes_taken: number; quizzes_total: number; total_time_seconds: number; is_me: boolean };

const currentMonth = `${todayInDhaka().slice(0, 7)}-01`;
const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.max(0, Math.floor(seconds % 60))).padStart(2, "0")}`;

// Helper to get initials for the avatars safely
const getInitials = (name: string) => name.substring(0, 2).toUpperCase();

export default function StudentLeaderboard() {
  const { user, profile, loading: authLoading } = useAuth();
  const { data: portalData, loading: portalLoading, error: portalError } = useStudentPortal();
  const studentId = portalData.student?.id;

  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState("");
  const [batchLoading, setBatchLoading] = useState(true);
  const [batchError, setBatchError] = useState("");
  const [month, setMonth] = useState(currentMonth);
  const [reloadKey, setReloadKey] = useState(0);
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBatches = useCallback(async () => {
    if (!studentId) { setBatchLoading(false); return; }
    setBatchLoading(true); setBatchError("");

    const { data, error: queryError } = await supabase.from("enrollments").select("batches(id, name)").eq("student_id", studentId).eq("status", "active");
    if (queryError) { setBatchError(queryError.message); setBatchLoading(false); return; }

    const unique = new Map<string, Batch>();
    for (const enrollment of (data ?? []) as EnrollmentBatch[]) {
      const batch = Array.isArray(enrollment.batches) ? enrollment.batches[0] : enrollment.batches;
      if (batch) unique.set(batch.id, batch);
    }
    const result = [...unique.values()];
    setBatches(result);
    setBatchId(current => result.some(batch => batch.id === current) ? current : result[0]?.id ?? "");
    setBatchLoading(false);
  }, [studentId]);

  useEffect(() => { if (!portalLoading && studentId) void loadBatches(); }, [portalLoading, studentId, loadBatches]);

  useEffect(() => {
    if (batchLoading) return;
    if (!batchId) { setRows([]); setLoading(false); return; }
    
    let active = true;
    setLoading(true); setError("");

    supabase.rpc("monthly_quiz_leaderboard", { p_batch_id: batchId, p_month: month }).then(({ data, error: rpcError }) => {
      if (!active) return;
      if (rpcError) setError(rpcError.message);
      else setRows((data ?? []) as LeaderboardRow[]);
      setLoading(false);
    });

    return () => { active = false; };
  }, [batchId, month, batchLoading, reloadKey]);

  if (authLoading || portalLoading) return <main className="mx-auto max-w-5xl space-y-4 px-4 py-5"><Skeleton className="h-12 w-48"/><Skeleton className="h-24 w-full"/><Skeleton className="h-64 w-full"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;

  const minMonth = shiftMonth(currentMonth, -11);
  const topThree = rows.filter(row => row.place <= 3);
  const rank1 = topThree.find(r => r.place === 1);
  const rank2 = topThree.find(r => r.place === 2);
  const rank3 = topThree.find(r => r.place === 3);
  
  const rankedRows = rows.filter(row => row.place >= 4 && row.place <= 10);
  const me = rows.find(row => row.is_me);

  const retry = () => { if (batchError) void loadBatches(); else setReloadKey(value => value + 1); };

  return (
    <main className="mx-auto max-w-5xl md:px-6 md:py-8 overflow-x-hidden min-h-screen bg-white">
      <div className="px-4 py-5 space-y-6">
        <PageHeader title="Leaderboard" subtitle="লিডারবোর্ড"/>

        {portalError && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{portalError}</p>}
        {batchError && <p role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{batchError}<Button variant="ghost" onClick={() => void loadBatches()}>Retry</Button></p>}

        {/* Sleek Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <Button variant="secondary" aria-label="Previous month" disabled={month <= minMonth} onClick={() => setMonth(value => `${shiftMonth(value.slice(0, 7), -1)}-01`)}>
              <ChevronLeft size={18}/>
            </Button>
            <div className="text-center flex-1 sm:flex-none">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-400">Batch Rank</p>
              <p className="font-bold text-slate-900 text-base sm:text-lg">{monthTitle(month.slice(0, 7))}</p>
            </div>
            <Button variant="secondary" aria-label="Next month" disabled={month >= currentMonth} onClick={() => setMonth(value => `${shiftMonth(value.slice(0, 7), 1)}-01`)}>
              <ChevronRight size={18}/>
            </Button>
          </div>
          
          {batches.length > 1 && (
            <div className="w-full sm:w-64">
               <Select value={batchId} onChange={event => setBatchId(event.target.value)} disabled={batchLoading}>
                  {batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
               </Select>
            </div>
          )}
        </div>
      </div>

      {loading || batchLoading ? (
        <div className="space-y-4 px-4"><div className="flex justify-center gap-6 h-48 items-end pb-8"><Skeleton className="h-24 w-24 rounded-full"/><Skeleton className="h-32 w-32 rounded-full"/><Skeleton className="h-24 w-24 rounded-full"/></div><Skeleton className="h-64 w-full rounded-t-[3rem]"/></div>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]"><span>{error}</span><Button variant="ghost" onClick={retry}>Retry</Button></div>
      ) : rows.length === 0 ? (
        <div className="px-4"><EmptyState title="No quizzes have closed this month yet" help="Try another month or batch when more quizzes have closed."/></div>
      ) : (
        <>
          {/* Minimal Floating Podium (Top 3) */}
          <div className="flex items-end justify-center gap-4 sm:gap-12 mt-12 mb-10 px-2">
             
             {/* Rank 2 (Left) */}
             {rank2 && (
               <div className="flex flex-col items-center w-24 sm:w-32">
                 <div className="relative">
                   <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-[3px] border-[#a3e635] bg-slate-50 text-xl font-black text-slate-700 shadow-sm">{getInitials(rank2.student_name)}</div>
                   <div className="absolute -bottom-2 left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-[#a3e635] text-xs font-bold text-black shadow-sm">2</div>
                 </div>
                 <div className="mt-5 flex w-full flex-col items-center text-center">
                   <p className="truncate w-full text-[13px] sm:text-base font-bold text-slate-900">{rank2.student_name}</p>
                   <p className="mt-0.5 text-[11px] sm:text-sm font-medium text-slate-500">{Number(rank2.avg_percent).toFixed(1)}%</p>
                 </div>
               </div>
             )}

             {/* Rank 1 (Center) */}
             {rank1 && (
               <div className="flex flex-col items-center w-28 sm:w-36 -translate-y-8 sm:-translate-y-10">
                 <div className="relative">
                   <Crown className="absolute -top-7 sm:-top-9 left-1/2 h-8 w-8 sm:h-10 sm:w-10 -translate-x-1/2 text-[#a3e635] fill-[#a3e635]" />
                   <div className="flex h-20 w-20 sm:h-28 sm:w-28 items-center justify-center rounded-full border-4 border-[#a3e635] bg-slate-50 text-2xl font-black text-slate-900 shadow-md">{getInitials(rank1.student_name)}</div>
                   <div className="absolute -bottom-3 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#a3e635] text-sm font-bold text-black shadow-sm">1</div>
                 </div>
                 <div className="mt-6 flex w-full flex-col items-center text-center">
                   <p className="truncate w-full text-base sm:text-lg font-bold text-slate-900">{rank1.student_name}</p>
                   <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-500">{Number(rank1.avg_percent).toFixed(1)}%</p>
                 </div>
               </div>
             )}

             {/* Rank 3 (Right) */}
             {rank3 && (
               <div className="flex flex-col items-center w-24 sm:w-32">
                 <div className="relative">
                   <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-[3px] border-[#a3e635] bg-slate-50 text-xl font-black text-slate-700 shadow-sm">{getInitials(rank3.student_name)}</div>
                   <div className="absolute -bottom-2 left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-[#a3e635] text-xs font-bold text-black shadow-sm">3</div>
                 </div>
                 <div className="mt-5 flex w-full flex-col items-center text-center">
                   <p className="truncate w-full text-[13px] sm:text-base font-bold text-slate-900">{rank3.student_name}</p>
                   <p className="mt-0.5 text-[11px] sm:text-sm font-medium text-slate-500">{Number(rank3.avg_percent).toFixed(1)}%</p>
                 </div>
               </div>
             )}
          </div>

          {/* Ranks 4 to 10 (Soft Green Container with Pill Rows) */}
          <div className="mt-8 rounded-t-[2.5rem] sm:rounded-t-[3.5rem] bg-[#f4fbf0] px-4 py-8 sm:px-8 sm:py-12 pb-32 min-h-[50vh]">
            {rankedRows.length > 0 && (
              <div className="space-y-3 max-w-2xl mx-auto">
                {rankedRows.map(row => (
                  <article key={`${row.place}-${row.student_name}`} className={`flex items-center gap-4 rounded-full p-2 pr-5 transition-all ${row.is_me ? "bg-[#a3e635] shadow-md scale-[1.01]" : "bg-white shadow-sm hover:shadow-md"}`}>
                    <span className={`w-8 text-center text-sm font-bold ${row.is_me ? "text-black" : "text-slate-500"}`}>{row.place}</span>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">
                      {getInitials(row.student_name)}
                    </div>
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <p className={`truncate font-bold text-sm sm:text-base ${row.is_me ? "text-black" : "text-slate-900"}`}>
                        {row.student_name}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`text-sm sm:text-base font-medium ${row.is_me ? "text-black/80" : "text-slate-500"}`}>{Number(row.avg_percent).toFixed(1)}%</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
            
            {!me && (
              <div className="mt-8"><EmptyState title="You have not taken a quiz this month" help="Take a quiz to appear on your batch leaderboard." action={<Link to="/student/quizzes" className="ds-button ds-button-secondary">Go to quizzes</Link>}/></div>
            )}
          </div>

          {/* Sticky Footer for User ranked > 10 */}
          {me && me.place > 10 && (
            <div className="fixed bottom-6 left-1/2 z-50 flex w-[92%] sm:w-[90%] max-w-lg -translate-x-1/2 items-center justify-between rounded-full bg-slate-900 px-5 sm:px-6 py-3.5 text-white shadow-xl">
              <div className="flex items-center gap-3">
                <span className="w-6 text-center text-sm font-bold text-slate-400">{me.place}</span>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-white">
                  {getInitials(me.student_name)}
                </div>
                <p className="truncate font-bold text-sm sm:text-base text-white">
                  {me.student_name} <span className="ml-1 text-[10px] text-slate-400 font-normal uppercase tracking-wider">(You)</span>
                </p>
              </div>
              <div className="shrink-0 text-right">
                <span className="text-sm sm:text-base font-medium text-[#a3e635]">{Number(me.avg_percent).toFixed(1)}%</span>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}