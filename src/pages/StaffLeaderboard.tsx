import { useCallback, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, Input, PageHeader, ResponsiveList, Select, Skeleton } from "@/components/design-system";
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

  if (authLoading) return <main className="mx-auto max-w-5xl space-y-4 px-4 py-5"><Skeleton className="h-12 w-48"/><Skeleton className="h-64 w-full"/></main>;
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

  return <main className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
    <PageHeader title="Leaderboard"/>
    {batchError && <p role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={18}/>{batchError}</span><Button variant="ghost" onClick={() => void loadBatches()}>Retry</Button></p>}
    <Card className="grid gap-4 sm:grid-cols-3">
      <Select label="Batch" value={batchId} disabled={batchLoading || batches.length === 0} onChange={event => setBatchId(event.target.value)}><option value="">Choose a batch</option>{batches.map(item=><option key={item.id} value={item.id}>{item.name}{item.branch ? ` · ${branches[item.branch]}` : ""}</option>)}</Select>
      <div><p className="mb-1.5 text-[14px] font-medium text-[var(--text-secondary)]">Month</p><div className="flex items-center justify-between gap-2"><Button variant="secondary" aria-label="Previous month" onClick={() => setMonth(value => `${shiftMonth(value.slice(0,7),-1)}-01`)}><ChevronLeft size={18}/></Button><p className="text-center text-sm font-semibold">{monthTitle(month.slice(0,7))}</p><Button variant="secondary" aria-label="Next month" disabled={month >= currentMonth} onClick={() => setMonth(value => `${shiftMonth(value.slice(0,7),1)}-01`)}><ChevronRight size={18}/></Button></div></div>
      <Input label="Minimum quizzes taken" type="number" min="1" step="1" value={minimum} onChange={event => setMinimum(event.target.value)}/>
    </Card>
    {batchLoading || loading ? <div className="space-y-3"><Skeleton className="h-12 w-64"/><Skeleton className="h-64 w-full"/></div> : error ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]"><span>{error}</span><Button variant="ghost" onClick={retry}>Retry</Button></div> : batches.length === 0 ? <EmptyState title="No active batches" help="Leaderboard results are available for active batches."/> : rows.length === 0 ? <EmptyState title="No students ranked" help="No students meet this month's quiz minimum for the selected batch."/> : <>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[var(--text-secondary)]">{rows.length} students ranked, {monthCount} quizzes this month</p><Button variant="secondary" onClick={exportCsv}><Download size={18}/>Export CSV</Button></div>
      <Card><ResponsiveList rows={rows} rowKey={row => `${row.place}-${row.student_name}`} primary="student_name" columns={[{ key: "place", label: "Place", render: row => `#${row.place}` }, { key: "student_name", label: "Name" }, { key: "avg_percent", label: "Average %", align: "right", render: row => <span className="tabular-nums">{Number(row.avg_percent).toFixed(1)}%</span> }, { key: "quizzes_taken", label: "Quizzes taken / total", render: row => `${row.quizzes_taken} / ${row.quizzes_total}` }, { key: "total_time_seconds", label: "Total time", align: "right", render: row => formatTime(row.total_time_seconds) }]}/></Card>
    </>}
  </main>;
}
