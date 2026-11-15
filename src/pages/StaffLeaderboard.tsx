import { useCallback, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, ChevronLeft, ChevronRight, Download, Trophy, Medal, Crown } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, EmptyState, Input, Select, Skeleton } from "@/components/design-system";
import { monthTitle, shiftMonth, todayInDhaka } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Role = "admin" | "teacher";
type Batch = { id: string; name: string; branch: "muktarpara" | "satpai" | "online" | null; is_active: boolean };
type LeaderboardRow = { place: number; student_name: string; avg_percent: number; quizzes_taken: number; quizzes_total: number; total_time_seconds: number; is_me: boolean };

const branches = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const currentMonth = `${todayInDhaka().slice(0, 7)}-01`;

function csvCell(value: string | number) { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }
function formatTime(seconds: number) { const value = Math.max(0, Math.floor(Number(seconds) || 0)); return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`; }

export default function StaffLeaderboard() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath: Role = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState("");
  const [batchLoading, setBatchLoading] = useState(true);
  const [batchError, setBatchError] = useState("");
  
  const [month, setMonth] = useState(currentMonth);
  const [minimum, setMinimum] = useState("1");
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const loadBatches = useCallback(async () => {
    setBatchLoading(true); setBatchError("");
    const { data, error: queryError } = await supabase.from("batches").select("id, name, branch, is_active").eq("is_active", true).order("name");
    if (queryError) { setBatchError(queryError.message); setBatchLoading(false); return; }
    const active = (data ?? []) as Batch[];
    setBatches(active);
    setBatchId(current => active.some(batch => batch.id === current) ? current : active[0]?.id ?? "");
    setBatchLoading(false);
  }, []);

  useEffect(() => { if (profile?.role === rolePath) void loadBatches(); }, [profile?.role, rolePath, loadBatches]);

  useEffect(() => {
    if (batchLoading) return;
    if (!batchId) { setRows([]); setLoading(false); return; }
    const minimumValue = Number(minimum);
    if (!Number.isInteger(minimumValue) || minimumValue < 1) { setError("Minimum quizzes taken must be a whole number of at least 1."); setLoading(false); return; }
    
    let active = true;
    setLoading(true); setError("");
    supabase.rpc("monthly_quiz_leaderboard", { p_batch_id: batchId, p_month: month, p_min_quizzes: minimumValue }).then(({ data, error: rpcError }) => {
      if (!active) return;
      if (rpcError) setError(rpcError.message);
      else setRows((data ?? []) as LeaderboardRow[]);
      setLoading(false);
    });
    return () => { active = false; };
  }, [batchId, batchLoading, month, minimum, reloadKey]);

  if (authLoading) return <main className="mx-auto max-w-5xl space-y-6 px-4 py-8"><Skeleton className="h-48 w-full rounded-[2.5rem]" /><Skeleton className="h-64 w-full rounded-[2.5rem]" /></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;

  const batch = batches.find(item => item.id === batchId);
  const monthCount = rows[0]?.quizzes_total ?? 0;

  const exportCsv = () => {
    const csvRows: (string | number)[][] = [["Place", "Name", "Average %", "Quizzes taken", "Quizzes total", "Total time seconds"], ...rows.map(row => [row.place, row.student_name, Number(row.avg_percent).toFixed(1), row.quizzes_taken, row.quizzes_total, row.total_time_seconds])];
    const csv = csvRows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    const batchSlug = (batch?.name ?? "batch").replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-|-$/g, "");
    anchor.download = `leaderboard-${batchSlug}-${month.slice(0, 7)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const retry = () => { if (batchError) void loadBatches(); else setReloadKey(value => value + 1); };

  const top3 = rows.slice(0, 3);
  const restOfRankings = rows.slice(3);

  return (
    <main className="mx-auto max-w-[1120px] space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50 dark:bg-slate-950 pb-24 transition-colors duration-300">
      
      {/* Premium Header & Filters */}
      <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-[2.5rem] border border-slate-200 dark:border-white/10 shadow-sm animate-in fade-in slide-in-from-top-4 duration-500 z-10 relative">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
              Leaderboard <Trophy size={28} className="text-amber-500"/>
            </h1>
            <p className="text-xs font-bold text-slate-400 mt-2 uppercase tracking-widest">Monthly quiz rankings</p>
          </div>
          {rows.length > 0 && (
            <button onClick={exportCsv} className="w-full sm:w-auto flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 text-sm font-bold uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-white/10 transition-colors shadow-sm">
              <Download size={18} strokeWidth={2.5}/> Export CSV
            </button>
          )}
        </div>

        {batchError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 p-4 text-sm font-bold text-red-700 dark:text-red-400 mb-6 shadow-sm">
            <span className="flex items-center gap-2"><AlertCircle size={18}/>{batchError}</span>
            <button onClick={() => void loadBatches()} className="underline hover:opacity-80">Retry</button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Batch" value={batchId} disabled={batchLoading || batches.length === 0} onChange={e => setBatchId(e.target.value)} className="bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-transparent h-12 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200">
            <option value="">Choose a batch</option>
            {batches.map(item => <option key={item.id} value={item.id}>{item.name}{item.branch ? ` · ${branches[item.branch]}` : ""}</option>)}
          </Select>
          
          <div>
            <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">Month</label>
            <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-white/5 h-12 rounded-xl p-1 border border-slate-200 dark:border-transparent">
              <button aria-label="Previous month" onClick={() => setMonth(v => `${shiftMonth(v.slice(0,7),-1)}-01`)} className="h-full px-4 rounded-lg hover:bg-white dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors"><ChevronLeft size={18} strokeWidth={2.5}/></button>
              <p className="text-center text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{monthTitle(month.slice(0,7))}</p>
              <button aria-label="Next month" disabled={month >= currentMonth} onClick={() => setMonth(v => `${shiftMonth(v.slice(0,7),1)}-01`)} className="h-full px-4 rounded-lg hover:bg-white dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors disabled:opacity-50"><ChevronRight size={18} strokeWidth={2.5}/></button>
            </div>
          </div>
          
          <Input label="Minimum Quizzes Needed" type="number" min="1" step="1" value={minimum} onChange={e => setMinimum(e.target.value)} className="bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-transparent h-12 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200"/>
        </div>
      </div>

      {/* Main Content Area */}
      {batchLoading || loading ? (
        <div className="space-y-4"><Skeleton className="h-64 w-full rounded-[2.5rem]" /><Skeleton className="h-[400px] w-full rounded-[2.5rem]" /></div>
      ) : error ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 p-5 text-sm font-bold text-red-700 dark:text-red-400 shadow-sm">
          <span>{error}</span><button onClick={retry} className="underline hover:opacity-80">Retry</button>
        </div>
      ) : batches.length === 0 ? (
        <div className="py-24 bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-200 dark:border-white/10 shadow-sm flex flex-col items-center justify-center text-center">
           <EmptyState title="No active batches" help="Leaderboard results are available for active batches."/>
        </div>
      ) : rows.length === 0 ? (
        <div className="py-24 bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-200 dark:border-white/10 shadow-sm flex flex-col items-center justify-center text-center">
           <EmptyState title="No students ranked" help={`No students have completed the minimum of ${minimum} quizzes this month.`}/>
        </div>
      ) : (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          
          <div className="flex justify-between items-center px-4">
             <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{rows.length} students ranked <span className="mx-2">·</span> {monthCount} quizzes this month</p>
          </div>

          {/* The Podium (Top 3 - High Contrast SaaS Style) */}
          <div className="grid grid-cols-3 gap-3 sm:gap-6 items-end justify-center px-2 sm:px-12 max-w-4xl mx-auto mb-12 h-64">
             
             {/* 2nd Place (Silver) */}
             {top3[1] && (
               <div className="flex flex-col items-center justify-end h-[85%] bg-white dark:bg-slate-900 rounded-t-3xl border-2 border-slate-300 dark:border-slate-600 shadow-lg shadow-slate-900/5 p-4 relative overflow-hidden group">
                 <div className="bg-slate-100 dark:bg-slate-800 h-10 w-10 sm:h-12 sm:w-12 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 shadow-inner mb-3 z-10">
                   <Medal size={20} strokeWidth={2.5}/>
                 </div>
                 <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 truncate w-full text-center z-10">{top3[1].student_name}</h3>
                 <p className="text-xl sm:text-2xl font-black tabular-nums text-slate-600 dark:text-slate-400 mt-1 tracking-tighter z-10">{Number(top3[1].avg_percent).toFixed(1)}<span className="text-xs sm:text-sm">%</span></p>
                 <span className="absolute bottom-2 font-black text-4xl sm:text-6xl text-slate-100 dark:text-white/5 tracking-tighter pointer-events-none">#2</span>
               </div>
             )}
             
             {/* 1st Place (Gold) */}
             {top3[0] && (
               <div className="flex flex-col items-center justify-end h-full bg-white dark:bg-slate-900 rounded-t-[2.5rem] border-2 border-amber-400 dark:border-amber-500/50 shadow-[0_8px_30px_rgba(245,158,11,0.15)] dark:shadow-[0_8px_30px_rgba(245,158,11,0.1)] p-4 sm:p-6 relative overflow-hidden group z-10">
                 <div className="absolute -top-8 -left-8 w-32 h-32 bg-amber-100/50 dark:bg-amber-500/10 rounded-full blur-2xl group-hover:scale-125 transition-transform duration-700"></div>
                 <div className="bg-amber-100 dark:bg-amber-500/20 h-12 w-12 sm:h-16 sm:w-16 rounded-full flex items-center justify-center text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30 shadow-inner mb-3 sm:mb-4 z-10 animate-bounce-subtle">
                   <Crown size={28} strokeWidth={2.5}/>
                 </div>
                 <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate w-full text-center z-10">{top3[0].student_name}</h3>
                 <p className="text-2xl sm:text-4xl font-black tabular-nums text-amber-600 dark:text-amber-400 mt-1 tracking-tighter z-10">{Number(top3[0].avg_percent).toFixed(1)}<span className="text-sm sm:text-base text-amber-500">%</span></p>
                 <span className="absolute bottom-2 font-black text-5xl sm:text-8xl text-amber-50 dark:text-amber-400/5 tracking-tighter pointer-events-none">#1</span>
               </div>
             )}

             {/* 3rd Place (Bronze) */}
             {top3[2] && (
               <div className="flex flex-col items-center justify-end h-[75%] bg-white dark:bg-slate-900 rounded-t-3xl border-2 border-orange-300 dark:border-orange-700/50 shadow-lg shadow-orange-900/5 p-4 relative overflow-hidden group">
                 <div className="bg-orange-50 dark:bg-orange-500/10 h-10 w-10 sm:h-12 sm:w-12 rounded-full flex items-center justify-center text-orange-600 dark:text-orange-400 shadow-inner mb-3 z-10">
                   <Medal size={20} strokeWidth={2.5}/>
                 </div>
                 <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 truncate w-full text-center z-10">{top3[2].student_name}</h3>
                 <p className="text-xl sm:text-2xl font-black tabular-nums text-orange-600 dark:text-orange-500 mt-1 tracking-tighter z-10">{Number(top3[2].avg_percent).toFixed(1)}<span className="text-xs sm:text-sm">%</span></p>
                 <span className="absolute bottom-2 font-black text-4xl sm:text-6xl text-orange-50 dark:text-orange-500/5 tracking-tighter pointer-events-none">#3</span>
               </div>
             )}
          </div>

          {/* Rest of the Rankings */}
          {restOfRankings.length > 0 && (
            <div className="space-y-3 max-w-4xl mx-auto">
              {restOfRankings.map((row) => (
                <article key={`${row.place}-${row.student_name}`} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 flex items-center gap-4 sm:gap-6 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-indigo-500/50 transition-all group">
                  
                  {/* Rank Circle */}
                  <div className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 rounded-full bg-slate-100 dark:bg-white/5 flex items-center justify-center text-sm font-black text-slate-600 dark:text-slate-400 group-hover:bg-blue-50 dark:group-hover:bg-indigo-500/10 group-hover:text-blue-600 dark:group-hover:text-indigo-400 transition-colors">
                    #{row.place}
                  </div>
                  
                  {/* Info & Progress */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">{row.student_name}</h3>
                    
                    <div className="mt-2 w-full max-w-[200px]">
                      <div className="flex justify-between items-end mb-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Quizzes</span>
                        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">{row.quizzes_taken} / {row.quizzes_total}</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 dark:bg-indigo-500 rounded-full transition-all duration-1000" style={{ width: `${Math.max(0, Math.min(100, (row.quizzes_taken / Math.max(1, row.quizzes_total)) * 100))}%` }}/>
                      </div>
                    </div>
                  </div>

                  {/* Score & Time */}
                  <div className="text-right shrink-0 flex flex-col items-end">
                    <p className="text-xl sm:text-2xl font-black tabular-nums tracking-tighter text-slate-900 dark:text-white">{Number(row.avg_percent).toFixed(1)}<span className="text-xs sm:text-sm text-slate-400 dark:text-slate-500 font-bold ml-0.5">%</span></p>
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mt-1">{formatTime(row.total_time_seconds)} <span className="opacity-60 hidden sm:inline">total time</span></p>
                  </div>
                  
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}