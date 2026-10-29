import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, Download, ExternalLink, LoaderCircle, Search, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type SortMode = "due" | "oldest" | "name";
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
  }, [branch, batch, overdueOnly, search, sort]);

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

  if (authLoading) return <main className="grid min-h-screen place-items-center"><LoaderCircle className="animate-spin text-blue-600"/></main>;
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

  return <main className="min-h-screen overflow-x-clip bg-[#f5f7fb] pb-[calc(6rem+env(safe-area-inset-bottom))] text-slate-900 lg:pl-64 lg:pb-8"><AdminNavigation/><div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8 lg:px-10">
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Admin</p><h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-bold sm:text-3xl">Dues <span className="text-sm font-medium text-slate-400">বকেয়া</span></h1><p className="mt-1 text-sm text-slate-500">Follow up on outstanding enrollment balances.</p></div><button onClick={exportCsv} disabled={!rows.length || loading} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:w-auto"><Download size={16}/>Export CSV</button></header>
    <section className="mb-4 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 sm:flex sm:items-center sm:justify-between"><p className="text-sm font-semibold text-blue-950">{loading ? "Loading summary…" : `${studentsShown} students shown`}</p><p className="mt-1 text-sm font-bold text-blue-800 sm:mt-0">Total due: {formatMoney(summaryDue)}</p></section>
    {batchError && <p role="alert" className="mb-3 text-sm text-amber-700">{batchError}</p>}
    <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5 md:p-6"><div className="mb-4 flex min-w-0 gap-2"><label className="relative min-w-0 flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or phone" className="h-11 w-full min-w-0 rounded-xl border border-slate-200 pl-10 pr-3 text-base outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 md:text-sm"/></label><button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 md:hidden"><SlidersHorizontal size={16}/>Filters</button></div>
      <div className={`${filtersOpen ? "grid" : "hidden"} mb-4 grid-cols-2 gap-2 md:grid md:grid-cols-4`}><select value={branch} onChange={e => setBranch(e.target.value)} className="form-input"><option value="all">All branches</option>{branches.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select><select value={batch} onChange={e => setBatch(e.target.value)} className="form-input"><option value="all">All batches</option>{batchOptions.map(item => <option key={item.batch_id} value={item.batch_id}>{item.batch_name}</option>)}</select><select value={sort} onChange={e => setSort(e.target.value as SortMode)} className="form-input"><option value="due">Highest due</option><option value="oldest">Oldest last payment</option><option value="name">Name</option></select><label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700"><input type="checkbox" checked={overdueOnly} onChange={e => setOverdueOnly(e.target.checked)} className="h-4 w-4 accent-blue-600"/>Overdue only</label></div>
      {actionError && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}
      {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><span className="flex items-center gap-2"><AlertCircle size={17}/>{error}</span><button onClick={() => void fetchRows(0, true)} className="min-h-11 px-2 font-bold underline">Retry</button></div>}
      {loading ? <div className="space-y-3">{[0,1,2].map(i => <div key={i} className="h-36 animate-pulse rounded-xl bg-slate-100"/>)}</div> : rows.length === 0 ? <div className="grid min-h-56 place-items-center rounded-xl border border-dashed border-slate-200 px-5 text-center"><div><p className="font-bold text-slate-800">No dues. Everyone is paid up.</p><p className="mt-1 text-sm text-slate-500">No rows match the selected filters.</p></div></div> : <>
        <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[980px] text-left"><thead><tr className="border-y border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400"><th className="px-3 py-3">Student</th><th className="px-3 py-3">Course / Batch</th><th className="px-3 py-3">Branch</th><th className="px-3 py-3">Payable</th><th className="px-3 py-3">Paid</th><th className="px-3 py-3">Due</th><th className="px-3 py-3">Last payment</th><th className="px-3 py-3">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map(row => <tr key={row.enrollment_id}><td className="px-3 py-4"><StudentLink row={row}/>{row.overdue_amount > 0 && <p className="mt-1"><OverdueBadge amount={row.overdue_amount}/></p>}{isThirtyDays(row) && <p className="mt-1"><AgeBadge/></p>}</td><td className="px-3 py-4 text-sm"><p className="font-medium">{row.course_name}</p><p className="text-slate-500">{row.batch_name}</p></td><td className="px-3 py-4 text-sm">{branchLabels[row.batch_branch]}</td><td className="px-3 py-4 text-sm">{formatMoney(row.payable)}</td><td className="px-3 py-4 text-sm">{formatMoney(row.paid)}</td><td className="px-3 py-4 text-sm font-bold text-red-700">{formatMoney(row.due)}</td><td className="px-3 py-4 text-sm">{row.last_payment_at ? new Date(row.last_payment_at).toLocaleDateString() : "No payment yet"}</td><td className="px-3 py-3"><Actions row={row} copied={copied === row.enrollment_id} onCopy={() => void copyReminder(row)}/></td></tr>)}</tbody></table></div>
        <div className="space-y-3 md:hidden">{rows.map(row => <article key={row.enrollment_id} className="rounded-xl border border-slate-200 p-3 sm:p-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><StudentLink row={row}/><p className="mt-1 break-words text-sm text-slate-600">{row.course_name} · {row.batch_name}</p><span className="mt-2 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{branchLabels[row.batch_branch]}</span></div><div className="flex shrink-0 flex-col items-end gap-1">{row.overdue_amount > 0 && <OverdueBadge amount={row.overdue_amount}/>} {isThirtyDays(row) && <AgeBadge/>}</div></div><div className="mt-3 grid grid-cols-3 gap-2 border-y border-slate-100 py-3"><SmallMoney label="Payable" amount={row.payable}/><SmallMoney label="Paid" amount={row.paid}/><SmallMoney label="Due" amount={row.due} red/></div><p className="mt-3 text-xs text-slate-500">Last payment: {row.last_payment_at ? new Date(row.last_payment_at).toLocaleDateString() : "No payment yet"}</p><Actions row={row} copied={copied === row.enrollment_id} onCopy={() => void copyReminder(row)}/></article>)}</div>
      </>}
      {hasMore && !loading && <button onClick={loadMore} disabled={loadingMore} className="mt-4 min-h-11 w-full rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{loadingMore ? "Loading more…" : "Load more"}</button>}
    </section>
  </div></main>;
}

function StudentLink({ row }: { row: DueRow }) { return <Link to={`/admin/students?student=${encodeURIComponent(row.student_id)}`} className="break-words font-bold text-slate-900 hover:text-blue-700 hover:underline">{row.full_name}</Link>; }
function Actions({ row, copied, onCopy }: { row: DueRow; copied: boolean; onCopy: () => void }) { const phone = (row.guardian_phone || row.phone).replace(/\D/g, ""); const message = reminder(row); return <div className="mt-3 flex flex-wrap gap-2"><a href={`tel:${phone}`} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700">Call</a><a href={`https://wa.me/88${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white"><ExternalLink size={13}/>WhatsApp</a><button onClick={onCopy} className="min-h-11 flex-1 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700">{copied ? "Copied" : "Copy message"}</button></div>; }
function OverdueBadge({ amount }: { amount: number }) { return <span className="inline-flex rounded-full bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700">Overdue {formatMoney(amount)}</span>; }
function AgeBadge() { return <span className="inline-flex rounded-full bg-orange-50 px-2 py-1 text-[11px] font-bold text-orange-800">30+ days</span>; }
function SmallMoney({ label, amount, red = false }: { label: string; amount: number; red?: boolean }) { return <div className="min-w-0"><p className="text-[11px] text-slate-500">{label}</p><p className={`break-words text-sm font-bold ${red ? "text-red-700" : "text-slate-800"}`}>{formatMoney(amount)}</p></div>; }
function formatMoney(value: number) { return `৳ ${Number(value || 0).toLocaleString("en-US")}`; }
function isThirtyDays(row: DueRow) { const date = row.last_payment_at ? Date.parse(row.last_payment_at) : row.enrolled_on ? Date.parse(`${row.enrolled_on}T00:00:00`) : NaN; return Number.isFinite(date) && Date.now() - date >= 30 * 24 * 60 * 60 * 1000; }
function csvCell(value: string | number) { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }
const branchLabels: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
