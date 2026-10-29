import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, Check, LoaderCircle, Search, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import { supabase } from "@/lib/supabase";

type PaymentStatus = "pending" | "approved" | "rejected";
type Payment = { id: string; enrollment_id: string; amount: number; method: "cash" | "bkash" | "nagad"; trx_id: string | null; status: PaymentStatus; submitted_at: string; note: string | null };
type EnrollmentInfo = { id: string; student_id: string; batch_id: string; course_id: string };
type StudentInfo = { id: string; full_name: string; phone: string };
type BatchInfo = { id: string; name: string };
type CourseInfo = { id: string; name: string };
type PaymentItem = Payment & { studentName: string; phone: string; batchName: string; courseName: string };
const tabs: PaymentStatus[] = ["pending", "approved", "rejected"];
const methods = { cash: "Cash", bkash: "bKash", nagad: "Nagad" };

export default function AdminPayments() {
  const { user, profile, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<PaymentStatus>("pending");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<PaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState<PaymentItem | null>(null);
  const [reason, setReason] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const loadItems = useCallback(async () => {
    setLoading(true); setError("");
    const { data: paymentData, error: paymentError } = await supabase.from("payments").select("id, enrollment_id, amount, method, trx_id, status, submitted_at, note").eq("status", status).order("submitted_at", { ascending: false });
    if (paymentError) { setError("Could not load payments. Please try again."); setLoading(false); return; }
    const payments = (paymentData ?? []) as Payment[];
    if (!payments.length) { setItems([]); setLoading(false); return; }
    const enrollmentResult = await supabase.from("enrollments").select("id, student_id, batch_id, course_id").in("id", payments.map(row => row.enrollment_id));
    if (enrollmentResult.error) { setError("Could not load payment details."); setLoading(false); return; }
    const enrollments = (enrollmentResult.data ?? []) as EnrollmentInfo[];
    const [studentsResult, batchesResult, coursesResult] = await Promise.all([
      supabase.from("students").select("id, full_name, phone").in("id", enrollments.map(row => row.student_id)),
      supabase.from("batches").select("id, name").in("id", enrollments.map(row => row.batch_id)),
      supabase.from("courses").select("id, name").in("id", enrollments.map(row => row.course_id)),
    ]);
    if (studentsResult.error || batchesResult.error || coursesResult.error) { setError("Could not load payment details."); setLoading(false); return; }
    const students = (studentsResult.data ?? []) as StudentInfo[];
    const batches = (batchesResult.data ?? []) as BatchInfo[];
    const courses = (coursesResult.data ?? []) as CourseInfo[];
    setItems(payments.map(payment => {
      const enrollment = enrollments.find(row => row.id === payment.enrollment_id);
      return { ...payment, studentName: students.find(row => row.id === enrollment?.student_id)?.full_name ?? "Unknown student", phone: students.find(row => row.id === enrollment?.student_id)?.phone ?? "—", batchName: batches.find(row => row.id === enrollment?.batch_id)?.name ?? "Unknown batch", courseName: courses.find(row => row.id === enrollment?.course_id)?.name ?? "Unknown course" };
    }));
    setLoading(false);
  }, [status]);

  useEffect(() => { if (profile?.role === "admin") void loadItems(); }, [profile?.role, loadItems]);
  const visibleItems = useMemo(() => { const term = search.trim().toLowerCase(); return items.filter(item => !term || item.studentName.toLowerCase().includes(term) || item.phone.toLowerCase().includes(term) || (item.trx_id ?? "").toLowerCase().includes(term)); }, [items, search]);

  const review = async (payment: PaymentItem, nextStatus: "approved" | "rejected", note?: string) => {
    if (!user) return;
    setReviewing(true); setReviewError("");
    const { error: updateError } = await supabase.from("payments").update({ status: nextStatus, reviewed_by: user.id, reviewed_at: new Date().toISOString(), ...(nextStatus === "rejected" ? { note } : {}) }).eq("id", payment.id);
    if (updateError) { setReviewError("Could not update this payment. Please try again."); setError("Could not update this payment. Please try again."); setReviewing(false); return; }
    setRejecting(null); setReason(""); setReviewing(false); await loadItems();
  };

  if (authLoading) return <main className="grid min-h-screen place-items-center"><LoaderCircle className="animate-spin text-blue-600"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  return <main className="min-h-screen overflow-x-clip bg-[#f5f7fb] pb-[calc(6rem+env(safe-area-inset-bottom))] text-slate-900 lg:pl-64 lg:pb-8"><AdminNavigation/><div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8 lg:px-10">
    <header className="mb-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Admin</p><h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-bold sm:text-3xl">Payments <span className="text-sm font-medium text-slate-400">পেমেন্ট তালিকা</span></h1></header>
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5 md:p-6"><div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-1 rounded-xl bg-slate-100 p-1">{tabs.map(tab => <button key={tab} onClick={() => setStatus(tab)} className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold capitalize sm:flex-none ${status === tab ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}>{tab}</button>)}</div><label className="relative block sm:w-80"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student, phone or TrxID" className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-base outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 md:text-sm"/></label></div>
      {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><span className="flex items-center gap-2"><AlertCircle size={17}/>{error}</span><button onClick={() => void loadItems()} className="min-h-11 px-2 font-bold underline">Retry</button></div>}
      {loading ? <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin"/>Loading payments…</div> : visibleItems.length === 0 ? <div className="flex min-h-56 flex-col items-center justify-center text-center"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Check size={22}/></div><p className="mt-3 font-bold">No {status} payments</p><p className="mt-1 text-sm text-slate-500">{search ? "Try another search." : "Payments will appear here."}</p></div> : <div className="space-y-3">{visibleItems.map(payment => <article key={payment.id} className="min-w-0 rounded-2xl border border-slate-200 p-4"><div className="flex min-w-0 flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-bold">{payment.studentName}</p><p className="mt-1 break-all text-sm text-slate-500">{payment.phone}</p></div><StatusBadge status={payment.status}/></div><div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-2 border-t border-slate-100 pt-3 text-sm"><span className="text-slate-500">Batch / Course</span><span className="break-words text-right">{payment.batchName} · {payment.courseName}</span><span className="text-slate-500">Amount</span><span className="text-right font-bold">৳{Number(payment.amount).toLocaleString()}</span><span className="text-slate-500">Method</span><span className="text-right">{methods[payment.method]}</span><span className="text-slate-500">TrxID</span><span className="break-all text-right">{payment.trx_id || "—"}</span><span className="text-slate-500">Submitted</span><span className="text-right">{new Date(payment.submitted_at).toLocaleString()}</span></div>{payment.note && <p className="mt-3 break-words rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Note: {payment.note}</p>}{payment.status === "pending" && <div className="mt-4 flex gap-2"><button onClick={() => { if (window.confirm("Approve this payment?")) void review(payment, "approved"); }} disabled={reviewing} className="min-h-11 flex-1 rounded-xl bg-emerald-600 px-3 text-sm font-bold text-white disabled:opacity-50">Approve</button><button onClick={() => { setRejecting(payment); setReason(""); setReviewError(""); }} className="min-h-11 flex-1 rounded-xl border border-red-200 px-3 text-sm font-bold text-red-700 hover:bg-red-50">Reject</button></div>}{payment.status === "approved" && <Link to={`/admin/receipts/${payment.id}`} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border px-4 text-sm font-bold text-blue-700">Receipt</Link>}</article>)}</div>}
    </section>
  </div>
  {rejecting && <div className="fixed inset-0 z-40 flex items-stretch justify-center bg-white sm:items-center sm:bg-slate-950/40 sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="reject-title" className="flex h-[100dvh] w-full flex-col bg-white sm:h-auto sm:max-w-lg sm:rounded-3xl"><header className="flex items-center justify-between border-b p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6"><h2 id="reject-title" className="text-lg font-bold">Reject payment</h2><button onClick={() => setRejecting(null)} className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-slate-100"><X size={18}/></button></header><div className="flex-1 space-y-3 p-4 sm:p-6"><p className="text-sm text-slate-600">Add a reason for rejecting {rejecting.studentName}’s payment.</p><textarea autoFocus value={reason} onChange={e => setReason(e.target.value)} className="min-h-32 w-full rounded-xl border border-slate-200 p-3 text-base outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" placeholder="Rejection reason"/>{reviewError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{reviewError}</p>}</div><footer className="flex gap-3 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6"><button onClick={() => setRejecting(null)} className="min-h-11 flex-1 rounded-xl border font-semibold">Cancel</button><button disabled={!reason.trim() || reviewing} onClick={() => void review(rejecting, "rejected", reason.trim())} className="min-h-11 flex-1 rounded-xl bg-red-600 font-bold text-white disabled:opacity-50">{reviewing ? "Saving…" : "Confirm rejection"}</button></footer></section></div>}
  </main>;
}

function StatusBadge({ status }: { status: PaymentStatus }) { const colors = { pending: "bg-amber-50 text-amber-800", approved: "bg-emerald-50 text-emerald-700", rejected: "bg-red-50 text-red-700" }; return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold capitalize ${colors[status]}`}>{status}</span>; }
