import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, Download, ExternalLink, Search, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, Checkbox, EmptyState, Input, Modal, PageHeader, ResponsiveList, Select, Skeleton, StatCard } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type SortMode = "due" | "oldest" | "name";
type AgeFilter = "all" | "0-30" | "31-60" | "61+";
type DueRow = { enrollment_id: string; student_id: string; full_name: string; phone: string; guardian_phone: string | null; student_branch: Branch | null; batch_id: string; batch_name: string; batch_branch: Branch; course_name: string; payable: number; paid: number; due: number; enrolled_on: string | null; last_payment_at: string | null; overdue_amount: number };
type BatchOption = { batch_id: string; batch_name: string };
const branches: { value: Branch; label: string }[] = [{ value: "muktarpara", label: "Muktarpara" }, { value: "satpai", label: "Satpai" }, { value: "online", label: "Online" }];
const PAGE_SIZE = 50;
const reminder = (row: DueRow) => `Assalamu alaikum. This is a reminder from Binary Academy. ${row.full_name}’s fee due is ৳${Number(row.due).toLocaleString("en-US")} for ${row.course_name}. Please pay via bKash/Nagad and submit the TrxID in the portal. Thank you. (বাইনারি একাডেমি)`;

export default function AdminDues() {
  const { user, profile, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<DueRow[]>([]);
  const [batchOptions, setBatchOptions] = useState<BatchOption[]>([]);
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("all");
  const [batch, setBatch] = useState("all");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sort, setSort] = useState<SortMode>("due");
  const [ageFilter, setAgeFilter] = useState<AgeFilter>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [batchError, setBatchError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [copied, setCopied] = useState("");
  const [actionError, setActionError] = useState("");
  const [offset, setOffset] = useState(0);

  const fetchRows = useCallback(async (start: number, reset: boolean) => {
    if (reset) { setLoading(true); setError(""); } else setLoadingMore(true);
    let query = supabase.from("due_list").select("enrollment_id, student_id, full_name, phone, guardian_phone, student_branch, batch_id, batch_name, batch_branch, course_name, payable, paid, due, enrolled_on, last_payment_at, overdue_amount");
    if (branch !== "all") query = query.eq("batch_branch", branch);
    if (batch !== "all") query = query.eq("batch_id", batch);
    if (overdueOnly) query = query.gt("overdue_amount", 0);
    if (ageFilter !== "all") {
      const now = Date.now();
      if (ageFilter === "0-30") {
        query = query.or(`and(last_payment_at.gte.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()},and(enrolled_on.gte.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null))`);
      } else if (ageFilter === "31-60") {
        query = query.or(`and(last_payment_at.lt.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()},last_payment_at.gte.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString()}),and(enrolled_on.lt.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},enrolled_on.gte.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null)`);
      } else if (ageFilter === "61+") {
        query = query.or(`and(last_payment_at.lt.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString()}),and(enrolled_on.lt.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null)`);
      }
    }
    const safeSearch = search.trim().replace(/[^a-zA-Z0-9\s-]/g, "");
    if (safeSearch) query = query.or(`full_name.ilike.%${safeSearch}%,phone.ilike.%${safeSearch}%`);
    if (sort === "due") query = query.order("due", { ascending: false });
    if (sort === "oldest") query = query.order("last_payment_at", { ascending: true, nullsFirst: true });
    if (sort === "name") query = query.order("full_name", { ascending: true });
    const { data, error: queryError } = await query.range(start, start + PAGE_SIZE - 1);
    if (queryError) { setError("Could not load dues. Please try again."); setLoading(false); setLoadingMore(false); return; }
    const newRows = (data ?? []) as DueRow[];
    setRows(existing => reset ? newRows : [...existing, ...newRows]);
    setOffset(start + newRows.length);
    setHasMore(newRows.length === PAGE_SIZE);
    setLoading(false); setLoadingMore(false);
  }, [branch, batch, overdueOnly, ageFilter, search, sort]);

  useEffect(() => { if (profile?.role === "admin") void fetchRows(0, true); }, [profile?.role, fetchRows]);
  useEffect(() => {
    if (profile?.role !== "admin") return;
    let active = true;
    supabase.from("due_list").select("batch_id, batch_name").order("batch_name").then(({ data, error: queryError }) => {
      if (!active) return;
      if (queryError) setBatchError("Could not load batch filters.");
      else {
        const unique = new Map<string, string>();
        for (const row of data ?? []) unique.set(row.batch_id, row.batch_name);
        setBatchOptions([...unique].map(([batch_id, batch_name]) => ({ batch_id, batch_name })));
      }
    });
    return () => { active = false; };
  }, [profile?.role]);

  const summaryDue = useMemo(() => rows.reduce((total, row) => total + Number(row.due), 0), [rows]);
  const studentsShown = useMemo(() => new Set(rows.map(row => row.student_id)).size, [rows]);

  if (authLoading) return <><div className="mx-auto max-w-5xl space-y-6"><Skeleton className="h-12 w-48"/><div className="grid grid-cols-2 gap-4"><Skeleton className="h-24"/><Skeleton className="h-24"/></div><Skeleton className="h-72 w-full"/></div></>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const exportCsv = () => {
    const dataRows = [
      ["Name", "Phone", "Guardian Phone", "Course", "Batch", "Branch", "Payable", "Paid", "Due", "Last Payment Date"],
      ...rows.map(row => [row.full_name, row.phone, row.guardian_phone ?? "", row.course_name, row.batch_name, branchLabels[row.batch_branch], row.payable, row.paid, row.due, row.last_payment_at ? new Date(row.last_payment_at).toLocaleDateString("en-US") : ""]),
    ];
    const csv = dataRows.map(line => line.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "binary-academy-dues.csv"; anchor.click(); URL.revokeObjectURL(url);
  };

  const copyReminder = async (row: DueRow) => {
    setActionError("");
    try { await navigator.clipboard.writeText(reminder(row)); setCopied(row.enrollment_id); window.setTimeout(() => setCopied(current => current === row.enrollment_id ? "" : current), 1800); }
    catch { setActionError("Could not copy the reminder. Please try again."); }
  };

  const loadMore = () => { if (!loadingMore && hasMore) void fetchRows(offset, false); };

  return <><div className="mx-auto max-w-[1120px] space-y-6 px-4 py-5 md:px-6 md:py-8 lg:px-8"><PageHeader title="Dues" subtitle="বকেয়া" actions={<Button variant="secondary" onClick={exportCsv} disabled={!rows.length || loading}><Download size={20} strokeWidth={1.75}/>Export CSV</Button>}/>
    <Card><div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2 md:grid-cols-[minmax(220px,1fr)_160px_180px_180px_150px_150px]"><div className="relative"><Search size={20} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"/><Input id="dues-search" aria-label="Search dues by student name or phone" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name or phone" className="pl-10"/></div><Button type="button" variant="secondary" onClick={() => setFiltersOpen(true)} className="md:hidden"><span className="inline-flex items-center gap-2"><SlidersHorizontal size={20} strokeWidth={1.75}/>Filters</span></Button><div className="hidden gap-2 md:contents"><Select id="dues-branch-filter" aria-label="Filter by branch" value={branch} onChange={event => setBranch(event.target.value)}><option value="all">All branches</option>{branches.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</Select><Select id="dues-age-filter" aria-label="Filter by days since last payment" value={ageFilter} onChange={event => setAgeFilter(event.target.value as AgeFilter)}><option value="all">All</option><option value="0-30">0-30 days</option><option value="31-60">31-60 days</option><option value="61+">61+ days</option></Select><Select id="dues-batch-filter" aria-label="Filter by batch" value={batch} onChange={event => setBatch(event.target.value)}><option value="all">All batches</option>{batchOptions.map(item => <option key={item.batch_id} value={item.batch_id}>{item.batch_name}</option>)}</Select><Select id="dues-sort-filter" aria-label="Sort dues" value={sort} onChange={event => setSort(event.target.value as SortMode)}><option value="due">Highest due</option><option value="oldest">Oldest last payment</option><option value="name">Name</option></Select><Checkbox id="dues-overdue-filter" label="Overdue only" checked={overdueOnly} onChange={event => setOverdueOnly(event.target.checked)}/></div></div>
      {actionError && <p role="alert" className="mb-3 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{actionError}</p>}
      {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={20} strokeWidth={1.75}/>{error}</span><Button variant="ghost" onClick={() => void fetchRows(0, true)}>Retry</Button></div>}
      {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-36 w-full"/>)}</div> : rows.length === 0 ? <EmptyState title="No dues. Everyone is paid up." help="No rows match the selected filters."/> : <ResponsiveList rows={rows} rowKey={row => row.enrollment_id} primary="full_name" columns={[{ key: "full_name", label: "Student", render: row => <div><StudentLink row={row}/><div className="mt-1 flex flex-wrap gap-1">{row.overdue_amount > 0 && <OverdueBadge amount={row.overdue_amount}/ >}{isThirtyDays(row) && <AgeBadge/>}</div></div> }, { key: "course_name", label: "Course / batch", render: row => <div><p className="font-medium text-[var(--text-primary)]">{row.course_name}</p><p className="text-[12px] text-[var(--text-secondary)]">{row.batch_name}</p></div> }, { key: "batch_branch", label: "Branch", render: row => <Badge tone="neutral">{branchLabels[row.batch_branch]}</Badge> }, { key: "payable", label: "Payable", align: "right", render: row => formatMoney(row.payable) }, { key: "paid", label: "Paid", align: "right", render: row => formatMoney(row.paid) }, { key: "due", label: "Due", align: "right", render: row => row.due > 0 ? <Badge tone="danger">{formatMoney(row.due)}</Badge> : formatMoney(row.due) }, { key: "last_payment_at", label: "Last payment", render: row => row.last_payment_at ? new Date(row.last_payment_at).toLocaleDateString() : "No payment yet" }]} actions={row => <Actions row={row} copied={copied === row.enrollment_id} onCopy={() => void copyReminder(row)}/>}/>}
      {hasMore && !loading && <Button variant="secondary" onClick={loadMore} disabled={loadingMore} loading={loadingMore} className="mt-4 w-full">{loadingMore ? "Loading more…" : "Load more"}</Button>}
    </Card>
  </div><Modal open={filtersOpen} onOpenChange={setFiltersOpen} title="Dues filters" description="Filter and sort outstanding balances." footer={<Button variant="secondary" onClick={() => setFiltersOpen(false)}>Done</Button>}><div className="space-y-4"><Select id="dues-branch-filter-mobile" label="Branch" value={branch} onChange={event => setBranch(event.target.value)}><option value="all">All branches</option>{branches.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</Select><Select id="dues-age-filter-mobile" label="Days since last payment" value={ageFilter} onChange={event => setAgeFilter(event.target.value as AgeFilter)}><option value="all">All</option><option value="0-30">0-30 days</option><option value="31-60">31-60 days</option><option value="61+">61+ days</option></Select><Select id="dues-batch-filter-mobile" label="Batch" value={batch} onChange={event => setBatch(event.target.value)}><option value="all">All batches</option>{batchOptions.map(item => <option key={item.batch_id} value={item.batch_id}>{item.batch_name}</option>)}</Select><Select id="dues-sort-filter-mobile" label="Sort by" value={sort} onChange={event => setSort(event.target.value as SortMode)}><option value="due">Highest due</option><option value="oldest">Oldest last payment</option><option value="name">Name</option></Select><Checkbox id="dues-overdue-filter-mobile" label="Overdue only" checked={overdueOnly} onChange={event => setOverdueOnly(event.target.checked)}/></div></Modal></>;
}

function StudentLink({ row }: { row: DueRow }) { return <Link to={`/admin/students?student=${encodeURIComponent(row.student_id)}`} className="break-words font-medium text-[var(--text-primary)] hover:text-[var(--accent-700)] hover:underline">{row.full_name}</Link>; }
function Actions({ row, copied, onCopy }: { row: DueRow; copied: boolean; onCopy: () => void }) { const phone = (row.guardian_phone || row.phone).replace(/\D/g, ""); const message = reminder(row); return <div className="grid gap-1"><a href={`tel:${phone}`} className="ds-button ds-button-secondary">Call</a><a href={`https://wa.me/88${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="ds-button ds-button-primary"><ExternalLink size={20} strokeWidth={1.75}/>WhatsApp</a><Button variant="secondary" onClick={onCopy}>{copied ? "Copied" : "Copy message"}</Button></div>; }
function OverdueBadge({ amount }: { amount: number }) { return <Badge tone="warning">Overdue {formatMoney(amount)}</Badge>; }
function AgeBadge() { return <Badge tone="warning">30+ days</Badge>; }
function formatMoney(value: number) { return `৳ ${Number(value || 0).toLocaleString("en-US")}`; }
function isThirtyDays(row: DueRow) { const date = row.last_payment_at ? Date.parse(row.last_payment_at) : row.enrolled_on ? Date.parse(`${row.enrolled_on}T00:00:00`) : NaN; return Number.isFinite(date) && Date.now() - date >= 30 * 24 * 60 * 60 * 1000; }
function csvCell(value: string | number) { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }
const branchLabels: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };