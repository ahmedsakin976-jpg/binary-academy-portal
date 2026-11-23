import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CalendarCheck2 } from "lucide-react";
import { Badge, Button, Card, EmptyState, Modal, Skeleton } from "@/components/design-system";
import { formatBatchDate, type BatchClassDay, type BatchClassSummary, type BatchWeek } from "@/hooks/useBatchClassSummary";
import { supabase } from "@/lib/supabase";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

function todayDhaka() { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
function branchText(branch: BatchClassSummary["branch"]) { return branch === "muktarpara" ? "Muktarpara" : branch === "satpai" ? "Satpai" : branch === "online" ? "Online" : ""; }

export function BatchClassDetail({ open, onOpenChange, batchId, batchName, summary }: { open: boolean; onOpenChange: (open: boolean) => void; batchId: string; batchName: string; summary?: BatchClassSummary }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [limit, setLimit] = useState(20);
  const [days, setDays] = useState<BatchClassDay[]>([]);
  const [weeks, setWeeks] = useState<BatchWeek[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const load = useCallback(async () => {
    if (!open || !batchId) return;
    setLoading(true); setError("");
    const [dayResult, weekResult] = await Promise.all([
      supabase.rpc("batch_class_days", { p_batch_id: batchId, p_from: from || null, p_to: to || null, p_limit: limit }),
      supabase.rpc("batch_classes_by_week", { p_batch_id: batchId, p_weeks: 8 }),
    ]);
    if (dayResult.error || weekResult.error) { setError(dayResult.error?.message ?? weekResult.error?.message ?? "Could not load batch class details."); setLoading(false); return; }
    const dayRows = (dayResult.data ?? []) as BatchClassDay[];
    setDays(dayRows); setHasMore(dayRows.length === limit); setWeeks((weekResult.data ?? []) as BatchWeek[]); setLoading(false);
  }, [batchId, from, limit, open, to]);
  useEffect(() => { void load(); }, [load]);
  const changeFrom = (value: string) => { setFrom(value); setLimit(20); };
  const changeTo = (value: string) => { setTo(value); setLimit(20); };

  return <Modal open={open} onOpenChange={onOpenChange} title={`${batchName} - classes conducted`} description={summary?.branch ? branchText(summary.branch) : undefined} fullScreen>
    <div className="space-y-4">
      <Card><div className="flex flex-wrap items-baseline gap-x-2"><strong className="text-4xl font-semibold tabular-nums text-[var(--accent-700)]">{summary?.total_classes ?? "—"}</strong><div><p className="text-sm font-semibold text-[var(--text-primary)]">Total classes conducted</p><p className="text-xs text-[var(--text-muted)]">{summary?.first_class ? `Since ${formatBatchDate(summary.first_class)} - till today` : "No class recorded yet"}</p></div></div><div className="mt-3 grid gap-2 text-sm text-[var(--text-secondary)] sm:grid-cols-2"><p>{summary?.classes_in_month ?? "—"} classes in selected month</p><p>Last class: {formatBatchDate(summary?.last_class ?? null)}{summary?.last_class ? ` · ${summary.days_since_last === 0 ? "today" : `${summary.days_since_last} days ago`}` : ""}</p><p>First class: {formatBatchDate(summary?.first_class ?? null)}</p><p>Avg attendance: {summary?.avg_attendance_percent == null ? "—" : `${summary.avg_attendance_percent}%`}</p></div></Card>
      <Card title="Classes by week"><div className="h-52 w-full">{loading && weeks.length === 0 ? <Skeleton className="h-full w-full"/> : error ? <p className="flex h-full items-center justify-center gap-2 text-sm text-[var(--status-danger-text)]"><AlertCircle size={16}/>{error}</p> : weeks.length === 0 ? <EmptyState title="No weekly class data"/> : <><p className="sr-only">Weekly class counts for the last eight weeks.</p><ResponsiveContainer width="100%" height="100%"><BarChart data={[...weeks].reverse().map(row => ({ ...row, week: formatBatchDate(row.week_start).slice(0, 5) }))} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}><CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--border)"/><XAxis dataKey="week" tick={{ fontSize: 11, fill: "var(--text-muted)" }}/><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-muted)" }}/><Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)" }}/><Bar dataKey="classes" fill="var(--accent-600)" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></>}</div></Card>
      <Card title="Class days"><div className="mb-4 grid gap-3 sm:grid-cols-2"><div><label htmlFor="batch-class-from" className="mb-1 block text-sm text-[var(--text-secondary)]">From (optional)</label><input id="batch-class-from" type="date" value={from} max={to || todayDhaka()} onChange={event => changeFrom(event.target.value)} className="form-input"/></div><div><label htmlFor="batch-class-to" className="mb-1 block text-sm text-[var(--text-secondary)]">To (optional)</label><input id="batch-class-to" type="date" value={to} min={from || undefined} max={todayDhaka()} onChange={event => changeTo(event.target.value)} className="form-input"/></div></div>
        {error && <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]"><span>{error}</span><Button variant="secondary" onClick={() => void load()}>Retry</Button></div>}
        {loading && days.length === 0 ? <div className="space-y-2"><Skeleton className="h-16 w-full"/><Skeleton className="h-16 w-full"/></div> : !error && days.length === 0 ? <EmptyState title="No class days in this date range."/> : <div className="space-y-2">{days.map(day => <article key={day.class_date} className="rounded-lg border border-[var(--border)] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{formatBatchDate(day.class_date)}</strong><span className="text-sm font-semibold">{day.attendance_percent == null ? "—" : `${day.attendance_percent}%`}</span></div><div className="mt-2 flex flex-wrap gap-2">{(["present", "late", "absent", "excused"] as const).map(status => <Badge key={status} tone={status === "present" ? "success" : status === "late" ? "warning" : "neutral"}>{status}: {day[status]}</Badge>)}</div></article>)}</div>}
        {hasMore && <div className="mt-3 text-center"><Button variant="secondary" loading={loading} onClick={() => setLimit(value => value + 20)}><CalendarCheck2 size={16}/>Load more</Button></div>}
      </Card>
    </div>
  </Modal>;
}
