import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, Download, Search, Phone, MessageSquare, Copy, CheckCircle2, User, MapPin, Wallet, AlertTriangle } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, EmptyState, Select, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type SortMode = "due" | "oldest" | "name";
type AgeFilter = "all" | "0-30" | "31-60" | "61+";
type DueRow = { enrollment_id: string; student_id: string; full_name: string; phone: string; guardian_phone: string | null; student_branch: Branch | null; batch_id: string; batch_name: string; batch_branch: Branch; course_name: string; payable: number; paid: number; due: number; enrolled_on: string | null; last_payment_at: string | null; overdue_amount: number };
type BatchOption = { batch_id: string; batch_name: string };

const branches: { value: Branch; label: string }[] = [{ value: "muktarpara", label: "Muktarpara" }, { value: "satpai", label: "Satpai" }, { value: "online", label: "Online" }];
const branchLabels: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const PAGE_SIZE = 50;

const reminder = (row: DueRow) => `Assalamu alaikum. This is a reminder from Binary Academy. ${row.full_name}’s fee due is ৳${Math.round(Number(row.due)).toLocaleString("en-US")} for ${row.course_name}. Please pay via bKash/Nagad and submit the TrxID in the portal. Thank you. (বাইনারি একাডেমি)`;

// FIX: Added Math.round to exactly match the Dashboard's whole-number formatting
const formatMoney = (value: number) => `৳ ${Math.round(Number(value || 0)).toLocaleString("en-US")}`;

const isThirtyDays = (row: DueRow) => { const date = row.last_payment_at ? Date.parse(row.last_payment_at) : row.enrolled_on ? Date.parse(`${row.enrolled_on}T00:00:00`) : NaN; return Number.isFinite(date) && Date.now() - date >= 30 * 24 * 60 * 60 * 1000; };
const csvCell = (value: string | number) => { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; };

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
  
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [batchError, setBatchError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [copied, setCopied] = useState("");
  const [actionError, setActionError] = useState("");
  const [offset, setOffset] = useState(0);

  // States for True Accurate Totals
  const [trueTotals, setTrueTotals] = useState({ payable: 0, paid: 0, due: 0, studentCount: 0 });
  const [loadingTotals, setLoadingTotals] = useState(true);

  // 1. Fetch Paginated Rows (for the grid)
  const fetchRows = useCallback(async (start: number, reset: boolean) => {
    if (reset) { setLoading(true); setError(""); } else setLoadingMore(true);
    
    let query = supabase.from("due_list").select("enrollment_id, student_id, full_name, phone, guardian_phone, student_branch, batch_id, batch_name, batch_branch, course_name, payable, paid, due, enrolled_on, last_payment_at, overdue_amount");
    
    if (branch !== "all") query = query.eq("batch_branch", branch);
    if (batch !== "all") query = query.eq("batch_id", batch);
    if (overdueOnly) query = query.gt("overdue_amount", 0);
    
    if (ageFilter !== "all") {
      const now = Date.now();
      if (ageFilter === "0-30") query = query.or(`and(last_payment_at.gte.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()},and(enrolled_on.gte.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null))`);
      else if (ageFilter === "31-60") query = query.or(`and(last_payment_at.lt.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()},last_payment_at.gte.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString()}),and(enrolled_on.lt.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},enrolled_on.gte.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null)`);
      else if (ageFilter === "61+") query = query.or(`and(last_payment_at.lt.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString()}),and(enrolled_on.lt.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null)`);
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

  // 2. Fetch True Actual Totals (for the top dashboard)
  useEffect(() => {
    const fetchActualTotals = async () => {
      setLoadingTotals(true);
      
      let query = supabase.from("due_list").select("payable, paid, due, student_id");
      
      if (branch !== "all") query = query.eq("batch_branch", branch);
      if (batch !== "all") query = query.eq("batch_id", batch);
      if (overdueOnly) query = query.gt("overdue_amount", 0);
      
      if (ageFilter !== "all") {
        const now = Date.now();
        if (ageFilter === "0-30") query = query.or(`and(last_payment_at.gte.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()},and(enrolled_on.gte.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null))`);
        else if (ageFilter === "31-60") query = query.or(`and(last_payment_at.lt.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()},last_payment_at.gte.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString()}),and(enrolled_on.lt.${new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},enrolled_on.gte.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null)`);
        else if (ageFilter === "61+") query = query.or(`and(last_payment_at.lt.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString()}),and(enrolled_on.lt.${new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]},last_payment_at.is.null)`);
      }
      
      const safeSearch = search.trim().replace(/[^a-zA-Z0-9\s-]/g, "");
      if (safeSearch) query = query.or(`full_name.ilike.%${safeSearch}%,phone.ilike.%${safeSearch}%`);
      
      // FIX: Added .limit(10000) to ensure Supabase doesn't clip the aggregation at 1000 rows
      const { data } = await query.limit(10000);
      
      if (data) {
        const totals = data.reduce((acc, row) => {
          acc.payable += Number(row.payable || 0);
          acc.paid += Number(row.paid || 0);
          acc.due += Number(row.due || 0);
          return acc;
        }, { payable: 0, paid: 0, due: 0 });
        
        const uniqueStudents = new Set(data.map(d => d.student_id)).size;
        
        setTrueTotals({ ...totals, studentCount: uniqueStudents });
      }
      setLoadingTotals(false);
    };

    if (profile?.role === "admin") void fetchActualTotals();
  }, [branch, batch, overdueOnly, ageFilter, search, profile?.role]);

  // 3. Fetch Batch Options for filters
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

  // Safe percentages based on true totals
  const paidPct = trueTotals.payable > 0 ? (trueTotals.paid / trueTotals.payable) * 100 : 0;
  const duePct = trueTotals.payable > 0 ? (trueTotals.due / trueTotals.payable) * 100 : 0;

  if (authLoading) return <div className="mx-auto max-w-7xl space-y-6 px-4 py-8"><Skeleton className="h-16 w-48 rounded-2xl"/><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><Skeleton className="h-32 rounded-2xl"/><Skeleton className="h-32 rounded-2xl"/></div><div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"><Skeleton className="h-[300px] rounded-[2rem]"/><Skeleton className="h-[300px] rounded-[2rem]"/><Skeleton className="h-[300px] rounded-[2rem]"/></div></div>;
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

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50/50 pb-24 overflow-x-hidden">
      
      {/* Premium Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">Dues & Collections</h1>
          <p className="flex items-center gap-2 mt-1 text-xs font-bold uppercase tracking-widest text-slate-400">
            <User size={14} /> Showing {trueTotals.studentCount} Students
          </p>
        </div>
        <Button onClick={exportCsv} disabled={!rows.length || loading} className="bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl px-5 py-3 font-bold flex items-center gap-2 transition-colors">
          <Download size={18} strokeWidth={2.5} /> Export CSV
        </Button>
      </header>

      {/* Collection vs Due Summary Dashboard */}
      {loadingTotals ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm space-y-4">
             <div className="flex justify-between items-center"><Skeleton className="h-6 w-32"/><Skeleton className="h-8 w-8 rounded-full"/></div>
             <Skeleton className="h-10 w-48"/>
             <Skeleton className="h-3 w-full rounded-full"/>
          </div>
          <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm space-y-4">
             <div className="flex justify-between items-center"><Skeleton className="h-6 w-32"/><Skeleton className="h-8 w-8 rounded-full"/></div>
             <Skeleton className="h-10 w-48"/>
             <Skeleton className="h-3 w-full rounded-full"/>
          </div>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-300">
          
          {/* Total Collected Card */}
          <article className="relative overflow-hidden bg-white rounded-[2rem] p-6 sm:p-8 border border-emerald-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-emerald-500/10 blur-2xl" />
            <div className="relative z-10 flex items-center justify-between mb-4">
              <span className="text-xs font-black uppercase tracking-widest text-emerald-600">Total Paid (Lifetime)</span>
              <div className="h-10 w-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-500"><Wallet size={20} strokeWidth={2.5}/></div>
            </div>
            <div className="relative z-10 mb-6">
              <p className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tighter">{formatMoney(trueTotals.paid)}</p>
              <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">From {formatMoney(trueTotals.payable)} Payable</p>
            </div>
            <div className="relative z-10">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Collection Rate</span>
                <span className="text-[10px] font-black text-emerald-600">{paidPct.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full transition-all duration-1000" style={{ width: `${paidPct}%` }} />
              </div>
            </div>
          </article>

          {/* Total Due Card */}
          <article className="relative overflow-hidden bg-white rounded-[2rem] p-6 sm:p-8 border border-red-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-red-500/10 blur-2xl" />
            <div className="relative z-10 flex items-center justify-between mb-4">
              <span className="text-xs font-black uppercase tracking-widest text-red-600">Total Outstanding</span>
              <div className="h-10 w-10 rounded-full bg-red-50 flex items-center justify-center text-red-500"><AlertTriangle size={20} strokeWidth={2.5}/></div>
            </div>
            <div className="relative z-10 mb-6">
              <p className="text-4xl sm:text-5xl font-black text-red-600 tracking-tighter">{formatMoney(trueTotals.due)}</p>
              <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">Remaining Balance</p>
            </div>
            <div className="relative z-10">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Due Rate</span>
                <span className="text-[10px] font-black text-red-600">{duePct.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-red-500 rounded-full transition-all duration-1000" style={{ width: `${duePct}%` }} />
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Floating Filter Bar */}
      <section className="bg-white/90 backdrop-blur-xl p-3 sm:p-4 rounded-[2rem] border border-slate-100 shadow-sm flex flex-col xl:flex-row gap-3 xl:items-center">
        <div className="relative flex-1 min-w-[250px]">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" strokeWidth={2.5}/>
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or phone..." className="w-full pl-11 pr-4 py-3.5 bg-slate-50 hover:bg-slate-100 focus:bg-white border-transparent focus:border-blue-500 focus:ring-blue-500 rounded-xl text-sm font-bold transition-all shadow-inner outline-none"/>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <Select value={branch} onChange={e => setBranch(e.target.value)} className="min-w-[140px] bg-slate-50 border-transparent rounded-xl text-xs font-bold h-12 shadow-sm cursor-pointer focus:ring-blue-500">
            <option value="all">All Branches</option>
            {branches.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
          </Select>
          
          <Select value={batch} onChange={e => setBatch(e.target.value)} className="min-w-[140px] bg-slate-50 border-transparent rounded-xl text-xs font-bold h-12 shadow-sm cursor-pointer focus:ring-blue-500">
            <option value="all">All Batches</option>
            {batchOptions.map(b => <option key={b.batch_id} value={b.batch_id}>{b.batch_name}</option>)}
          </Select>
          
          <Select value={ageFilter} onChange={e => setAgeFilter(e.target.value as AgeFilter)} className="min-w-[120px] bg-slate-50 border-transparent rounded-xl text-xs font-bold h-12 shadow-sm cursor-pointer focus:ring-blue-500">
            <option value="all">Any Age</option>
            <option value="0-30">0-30 Days</option>
            <option value="31-60">31-60 Days</option>
            <option value="61+">61+ Days</option>
          </Select>

          <Select value={sort} onChange={e => setSort(e.target.value as SortMode)} className="min-w-[140px] bg-slate-50 border-transparent rounded-xl text-xs font-bold h-12 shadow-sm cursor-pointer focus:ring-blue-500">
            <option value="due">Highest Due</option>
            <option value="oldest">Oldest Payment</option>
            <option value="name">Name A-Z</option>
          </Select>

          <label className="flex items-center gap-2 px-4 h-12 bg-red-50 hover:bg-red-100 border border-red-100 text-red-700 rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-sm">
            <input type="checkbox" checked={overdueOnly} onChange={e => setOverdueOnly(e.target.checked)} className="rounded text-red-600 focus:ring-red-500 border-red-300 w-4 h-4" />
            Overdue Only
          </label>
        </div>
      </section>

      {/* Error & Action Alerts */}
      {actionError && <div role="alert" className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm font-bold shadow-sm">{actionError}</div>}
      {batchError && <div role="alert" className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm font-bold shadow-sm">{batchError}</div>}
      {error && <div role="alert" className="flex items-center justify-between p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm font-bold shadow-sm"><span className="flex items-center gap-2"><AlertCircle size={20}/>{error}</span><Button variant="ghost" onClick={() => void fetchRows(0, true)} className="hover:bg-red-100">Retry</Button></div>}

      {/* Grid Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-[320px] rounded-[2rem]"/>)}
        </div>
      ) : rows.length === 0 ? (
        <div className="py-24 bg-white rounded-[3rem] border border-slate-100 shadow-sm flex justify-center">
          <EmptyState title="All Clear" help="Everyone is paid up or no rows match your filters." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rows.map((row, index) => {
            const hasDue = row.due > 0;
            const hasOverdue = row.overdue_amount > 0;
            const isOld = isThirtyDays(row);
            const phone = (row.guardian_phone || row.phone).replace(/\D/g, "");
            
            return (
              <article 
                key={`${row.enrollment_id}-${index}`} 
                className={`group relative flex flex-col justify-between rounded-[2rem] bg-white p-6 sm:p-8 border shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all duration-300 hover:-translate-y-1 hover:shadow-xl animate-in fade-in slide-in-from-bottom-4 ${hasOverdue ? 'border-red-100 hover:border-red-300' : hasDue ? 'border-amber-100 hover:border-amber-300' : 'border-slate-100 hover:border-slate-300'}`}
              >
                {/* Header (Identity) */}
                <div className="flex items-start gap-4">
                  <div className={`flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-full text-sm font-black border-2 border-white shadow-sm ${hasOverdue ? 'bg-red-100 text-red-700' : hasDue ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                    {row.full_name.substring(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1 pt-1">
                    <Link to={`/admin/students?student=${encodeURIComponent(row.student_id)}`} className="truncate block text-lg font-black text-slate-900 group-hover:text-blue-600 transition-colors">
                      {row.full_name}
                    </Link>
                    <p className="mt-0.5 truncate text-xs font-bold text-slate-500 tracking-wide">
                      {row.phone}
                    </p>
                  </div>
                </div>

                {/* Tags Row */}
                <div className="flex flex-wrap items-center gap-1.5 mt-4">
                  <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-md text-[9px] font-black uppercase tracking-widest truncate max-w-[120px]">{row.course_name}</span>
                  <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-md text-[9px] font-black uppercase tracking-widest truncate max-w-[100px]">{row.batch_name}</span>
                  <span className="px-2 py-1 bg-blue-50 text-blue-600 rounded-md text-[9px] font-black uppercase tracking-widest"><MapPin size={10} className="inline mr-0.5 -mt-0.5"/>{branchLabels[row.batch_branch]}</span>
                </div>

                {/* Centerpiece: Finances */}
                <div className={`mt-5 mb-6 p-4 rounded-2xl border ${hasOverdue ? 'bg-red-50/50 border-red-100/50' : hasDue ? 'bg-amber-50/50 border-amber-100/50' : 'bg-slate-50 border-slate-100/50'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Paid: {formatMoney(row.paid)} / {formatMoney(row.payable)}</span>
                    <span className="text-[10px] font-bold text-slate-400">{row.last_payment_at ? `Last paid: ${new Date(row.last_payment_at).toLocaleDateString("en-GB")}` : "No payments"}</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                     <p className={`text-4xl sm:text-5xl font-black tracking-tighter ${hasOverdue ? 'text-red-600' : hasDue ? 'text-amber-600' : 'text-slate-900'}`}>
                       {formatMoney(row.due)}
                     </p>
                     <div className="flex flex-col gap-1 items-end">
                       {hasOverdue && <span className="px-2 py-1 bg-red-100 text-red-700 border border-red-200 rounded-md text-[9px] font-black uppercase tracking-widest animate-pulse">Overdue</span>}
                       {isOld && !hasOverdue && <span className="px-2 py-1 bg-amber-100 text-amber-700 border border-amber-200 rounded-md text-[9px] font-black uppercase tracking-widest">30+ Days</span>}
                     </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="mt-auto flex items-center gap-2">
                  <a href={`tel:${phone}`} className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex justify-center items-center gap-2 text-xs font-black uppercase tracking-widest transition-colors shadow-sm">
                    <Phone size={16} strokeWidth={2.5}/> Call
                  </a>
                  <a href={`https://wa.me/88${phone}?text=${encodeURIComponent(reminder(row))}`} target="_blank" rel="noreferrer" className="flex-1 h-12 bg-emerald-100 hover:bg-emerald-200 text-emerald-700 rounded-xl flex justify-center items-center gap-2 text-xs font-black uppercase tracking-widest transition-colors shadow-sm">
                    <MessageSquare size={16} strokeWidth={2.5}/> Text
                  </a>
                  <button onClick={() => copyReminder(row)} className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center transition-colors shadow-sm ${copied === row.enrollment_id ? 'bg-teal-500 text-white' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`} title="Copy Reminder">
                    {copied === row.enrollment_id ? <CheckCircle2 size={18} strokeWidth={3}/> : <Copy size={18} strokeWidth={2.5}/>}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {hasMore && !loading && (
        <div className="pt-8 flex justify-center">
          <Button onClick={loadMore} disabled={loadingMore} loading={loadingMore} className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-blue-600 rounded-full px-8 py-3 font-black uppercase tracking-widest shadow-sm transition-all">
            {loadingMore ? "Loading more..." : "Load More Students"}
          </Button>
        </div>
      )}
    </main>
  );
}