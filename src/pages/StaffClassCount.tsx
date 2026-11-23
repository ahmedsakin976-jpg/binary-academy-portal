import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, RotateCw } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, Select, SegmentedControl, Skeleton, Toggle } from "@/components/design-system";
import { BatchClassDetail } from "@/components/batches/BatchClassDetail";
import { formatBatchDate, type BatchClassSummary } from "@/hooks/useBatchClassSummary";
import { supabase } from "@/lib/supabase";

 type Branch = "muktarpara" | "satpai" | "online";
type SortMode = "name" | "most" | "least" | "longest";
const branches: { value: Branch | "all"; label: string }[] = [{ value: "all", label: "All" }, { value: "muktarpara", label: "Muktarpara" }, { value: "satpai", label: "Satpai" }, { value: "online", label: "Online" }];
const monthOptions = Array.from({ length: 12 }, (_, index) => { const now = new Date(); const dhaka = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Dhaka" })); const date = new Date(Date.UTC(dhaka.getFullYear(), dhaka.getMonth() - index, 1)); return { value: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`, label: date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) }; });
const branchLabels: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };

export default function StaffClassCount() {
  const { profile, loading: authLoading } = useAuth();
  const [branch, setBranch] = useState<Branch | "all">("all"); const [month, setMonth] = useState(""); const [includeInactive, setIncludeInactive] = useState(false); const [sort, setSort] = useState<SortMode>("name");
  const [rows, setRows] = useState<BatchClassSummary[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [active, setActive] = useState<BatchClassSummary | null>(null);
  const loadSummary = useCallback(async () => {
    setLoading(true); setError(""); setRows([]);
    const { data, error: rpcError } = await supabase.rpc("batch_classes_summary", { p_branch: branch === "all" ? null : branch, p_month: month || null, p_include_inactive: includeInactive });
    if (rpcError) { setError(rpcError.message); setLoading(false); return; }
    setRows((data ?? []) as BatchClassSummary[]); setLoading(false);
  }, [branch, month, includeInactive]);
  useEffect(() => { if (profile?.role === "admin" || profile?.role === "teacher") void loadSummary(); }, [profile?.role, loadSummary]);
  const sortedRows = useMemo(() => [...rows].sort((a, b) => sort === "most" ? b.total_classes - a.total_classes : sort === "least" ? a.total_classes - b.total_classes : sort === "longest" ? (b.days_since_last ?? -1) - (a.days_since_last ?? -1) : a.batch_name.localeCompare(b.batch_name)), [rows, sort]);
  const monthClasses = rows.reduce((total, row) => total + row.classes_in_month, 0);
  if (authLoading) return <main className="app-content space-y-4"><Skeleton className="h-28"/><Skeleton className="h-40"/><Skeleton className="h-40"/></main>;
  if (!profile || (profile.role !== "admin" && profile.role !== "teacher")) return <Navigate to="/" replace/>;
  return <main className="mx-auto min-h-screen max-w-7xl space-y-5 px-4 py-5 pb-24 md:px-8 md:py-8">
    <header className="space-y-4"><div><h1 className="text-[28px] font-semibold leading-tight text-[var(--text-primary)]">Classes Conducted</h1><p lang="bn" className="mt-1 text-sm text-[var(--text-muted)]">ক্লাস সম্পন্ন</p></div><div className="flex flex-col gap-3"><SegmentedControl value={branch} onChange={value => setBranch(value as Branch | "all")} items={branches}/><div className="flex flex-wrap items-center gap-4"><Select aria-label="Month" value={month} onChange={event => setMonth(event.target.value)}><option value="">This month</option>{monthOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</Select><Toggle checked={includeInactive} onChange={setIncludeInactive} label="Show inactive batches"/></div></div></header>
    <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-sm text-[var(--text-secondary)]">A class is a day on which attendance was taken for the batch.</p>
    <section className="grid grid-cols-2 gap-3" aria-label="Class summary"><Card><p className="text-sm text-[var(--text-secondary)]">Batches</p><p className="mt-1 text-2xl font-semibold tabular-nums">{loading ? "—" : rows.length}</p></Card><Card><p className="text-sm text-[var(--text-secondary)]">Classes this month</p><p className="mt-1 text-2xl font-semibold tabular-nums">{loading ? "—" : monthClasses}</p></Card></section>
    <div className="flex flex-wrap items-end justify-between gap-3"><h2 className="text-lg font-semibold text-[var(--text-primary)]">Batches</h2><Select label="Sort by" value={sort} onChange={event => setSort(event.target.value as SortMode)}><option value="name">Batch name</option><option value="most">Most classes</option><option value="least">Least classes</option><option value="longest">Longest since last class</option></Select></div>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={18}/>{error}</span><Button variant="secondary" onClick={() => void loadSummary()}><RotateCw size={16}/>Retry</Button></div>}
    {loading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0,1,2,3,4,5].map(item => <Card key={item}><Skeleton className="h-7 w-2/3"/><Skeleton className="mt-5 h-10 w-1/2"/><Skeleton className="mt-4 h-20 w-full"/></Card>)}</div> : !error && sortedRows.length === 0 ? <EmptyState title="No batches match these filters."/> : !error && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sortedRows.map(row => <button type="button" key={row.batch_id} onClick={() => setActive(row)} className="min-h-44 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"><Card className="h-full transition-colors hover:border-[var(--accent-600)]"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="min-w-0 text-base font-semibold text-[var(--text-primary)]">{row.batch_name}</h3><Badge tone={row.is_active ? "success" : "neutral"}>{row.branch ? branchLabels[row.branch] : "No branch"}</Badge></div><p className="mt-4 flex items-baseline gap-2"><span className="text-4xl font-semibold tabular-nums text-[var(--accent-700)]">{row.total_classes}</span><span className="text-sm text-[var(--text-secondary)]">classes conducted</span></p><div className="mt-3 space-y-1 text-sm text-[var(--text-secondary)]"><p>{row.classes_in_month} this month</p><p>Last class {formatBatchDate(row.last_class)}{row.last_class ? ` (${row.days_since_last === 0 ? "today" : `${row.days_since_last} days ago`})` : ""}</p><p>Avg attendance {row.avg_attendance_percent == null ? "—" : `${row.avg_attendance_percent}%`}</p></div>{row.total_classes === 0 && <p className="mt-3 rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">No class recorded yet</p>}{row.days_since_last != null && row.days_since_last > 7 && <p className="mt-2 rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">No class for {row.days_since_last} days</p>}</Card></button>)}</div>}
    {active && <BatchClassDetail open={!!active} onOpenChange={open => { if (!open) setActive(null); }} batchId={active.batch_id} batchName={active.batch_name} summary={active}/>}
  </main>;
}
