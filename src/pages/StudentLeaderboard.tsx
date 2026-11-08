import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge, Button, Card, EmptyState, PageHeader, Select, Skeleton } from "@/components/design-system";
import { useAuth } from "@/auth/AuthContext";
import { monthTitle, shiftMonth, todayInDhaka } from "@/lib/dhakaDate";
import { useStudentPortal } from "@/student/StudentPortal";
import { supabase } from "@/lib/supabase";

type Batch = { id: string; name: string };
type EnrollmentBatch = { batches: Batch | Batch[] | null };
type LeaderboardRow = { place: number; student_name: string; avg_percent: number; quizzes_taken: number; quizzes_total: number; total_time_seconds: number; is_me: boolean };
const currentMonth = `${todayInDhaka().slice(0, 7)}-01`;
const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.max(0, Math.floor(seconds % 60))).padStart(2, "0")}`;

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

  if (authLoading || portalLoading) return <main className="mx-auto max-w-5xl space-y-4 px-4 py-5"><Skeleton className="h-12 w-48"/><Skeleton className="h-40 w-full"/><Skeleton className="h-64 w-full"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;

  const minMonth = shiftMonth(currentMonth, -11);
  const topThree = rows.filter(row => row.place <= 3);
  const rankedRows = rows.filter(row => row.place >= 4 && row.place <= 10);
  const me = rows.find(row => row.is_me);
  const retry = () => { if (batchError) void loadBatches(); else setReloadKey(value => value + 1); };

  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 md:px-6 md:py-8">
    <PageHeader title="Leaderboard" subtitle="লিডারবোর্ড"/>
    {portalError && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{portalError}</p>}
    {batchError && <p role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{batchError}<Button variant="ghost" onClick={() => void loadBatches()}>Retry</Button></p>}
    <Card className="grid gap-4 sm:grid-cols-2">
      <div><p className="mb-2 text-sm font-medium text-[var(--text-secondary)]">Month</p><div className="flex items-center justify-between gap-2"><Button variant="secondary" aria-label="Previous month" disabled={month <= minMonth} onClick={() => setMonth(value => `${shiftMonth(value.slice(0, 7), -1)}-01`)}><ChevronLeft size={18}/></Button><p className="text-center font-semibold">{monthTitle(month.slice(0, 7))}</p><Button variant="secondary" aria-label="Next month" disabled={month >= currentMonth} onClick={() => setMonth(value => `${shiftMonth(value.slice(0, 7), 1)}-01`)}><ChevronRight size={18}/></Button></div></div>
      {batches.length > 1 && <Select label="Batch" value={batchId} onChange={event => setBatchId(event.target.value)} disabled={batchLoading}>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select>}
    </Card>
    {loading || batchLoading ? <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3">{[0,1,2].map(item=><Skeleton key={item} className="h-36"/>)}</div><Skeleton className="h-64 w-full"/></div> : error ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]"><span>{error}</span><Button variant="ghost" onClick={retry}>Retry</Button></div> : rows.length === 0 ? <EmptyState title="No quizzes have closed this month yet" help="Try another month or batch when more quizzes have closed."/> : <>
      <div className="grid gap-3 sm:grid-cols-3">{topThree.map(row=><Card key={`${row.place}-${row.student_name}`} className={`min-h-36 ${row.is_me ? "border-[var(--accent-600)] bg-[var(--accent-50)]" : ""}`}><div className="flex items-start justify-between gap-2"><Badge tone={row.place === 1 ? "warning" : "neutral"}>#{row.place}</Badge>{row.is_me && <Badge tone="info">You</Badge>}</div><p className="mt-4 break-words text-[18px] font-semibold">{row.student_name}</p><p className="mt-1 tabular-nums text-[24px] font-semibold">{Number(row.avg_percent).toFixed(1)}%</p></Card>)}</div>
      {rankedRows.length > 0 && <Card title="Places 4 to 10"><div className="space-y-2">{rankedRows.map(row=><article key={`${row.place}-${row.student_name}`} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${row.is_me ? "border-[var(--accent-600)] bg-[var(--accent-50)]" : "border-[var(--border)]"}`}><div className="flex min-w-0 items-center gap-3"><Badge tone="neutral">#{row.place}</Badge><p className="break-words font-medium">{row.student_name}</p>{row.is_me && <Badge tone="info">You</Badge>}</div><div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--text-secondary)]"><span className="tabular-nums">{Number(row.avg_percent).toFixed(1)}%</span><span>Quizzes {row.quizzes_taken}/{row.quizzes_total}</span><span>{formatTime(row.total_time_seconds)}</span></div></article>)}</div></Card>}
      {me && me.place > 10 && <Card className="border-[var(--accent-600)] bg-[var(--accent-50)]"><p className="font-semibold">Your rank: #{me.place} · <span className="tabular-nums">{Number(me.avg_percent).toFixed(1)}%</span> · {me.quizzes_taken}/{me.quizzes_total} quizzes</p></Card>}
      {!me && <EmptyState title="You have not taken a quiz this month" help="Take a quiz to appear on your batch leaderboard." action={<Link to="/student/quizzes" className="ds-button ds-button-secondary">Go to quizzes</Link>}/>}
      <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><summary className="min-h-11 cursor-pointer font-medium">How is this calculated?</summary><p className="pt-2 text-sm leading-6 text-[var(--text-secondary)]">Each quiz counts as a percentage of its total marks. Your monthly score is the average across all quizzes your batch had this month, and a missed quiz counts as 0%. Ties are decided by total time. Only quizzes that have closed are included.</p></details>
    </>}
  </main>;
}
