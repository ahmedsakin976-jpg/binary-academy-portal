import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, Card, EmptyState, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type MaybeArray<T> = T | T[] | null;
type Related = { id?: string; total_fee?: number; discount?: number; student?: MaybeArray<{ full_name: string; phone: string; student_code: string | null }>; batch?: MaybeArray<{ name: string; branch: string | null }>; course?: MaybeArray<{ name: string }> };
type Payment = { id: string; amount: number; method: "bkash" | "nagad" | "cash"; trx_id: string | null; status: string; submitted_at: string; reviewed_at: string | null; enrollment: MaybeArray<Related> };
type Balance = { payable: number; paid: number; due: number };
const first = <T,>(value: MaybeArray<T>): T | null => Array.isArray(value) ? value[0] ?? null : value;
const formatDate = (value: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));
const methods = { cash: "Cash", bkash: "bKash", nagad: "Nagad" };

export default function AdminReceipt() {
  const { paymentId } = useParams();
  const { user, profile, loading: authLoading } = useAuth();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [balance, setBalance] = useState<Balance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!paymentId) return;
    setLoading(true); setError("");
    const result = await supabase.from("payments").select("id, amount, method, trx_id, status, submitted_at, reviewed_at, enrollment:enrollments(id, total_fee, discount, student:students(full_name, phone, student_code), batch:batches(name, branch), course:courses(name))").eq("id", paymentId).maybeSingle();
    if (result.error) { setError("Could not load this receipt. Please try again."); setLoading(false); return; }
    if (!result.data) { setPayment(null); setBalance(null); setLoading(false); return; }
    const record = result.data as unknown as Payment;
    const enrollment = first(record.enrollment);
    if (!enrollment?.id) { setError("Could not load receipt enrollment details."); setLoading(false); return; }
    const balanceResult = await supabase.from("enrollment_balances").select("payable, paid, due").eq("enrollment_id", enrollment.id).maybeSingle();
    if (balanceResult.error) { setError("Could not load the remaining balance. Please try again."); setLoading(false); return; }
    setPayment(record); setBalance(balanceResult.data as Balance | null); setLoading(false);
  }, [paymentId]);
  useEffect(() => { if (profile?.role === "admin") void load(); }, [profile?.role, load]);
  const printReceipt = () => { if (!loading && payment?.status === "approved") window.print(); };
  if (authLoading) return <main className="mx-auto max-w-3xl space-y-4 p-4"><Skeleton className="h-12 w-40"/><Skeleton className="h-96 w-full"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;
  if (loading) return <main className="mx-auto max-w-3xl space-y-4 p-4"><Skeleton className="h-12 w-40"/><Skeleton className="h-96 w-full"/></main>;
  if (error) return <main className="mx-auto max-w-3xl p-4"><EmptyState title="Could not load receipt" help={error} action={<Button variant="secondary" onClick={() => void load()}>Retry</Button>}/></main>;
  if (!payment) return <main className="mx-auto max-w-3xl p-4"><EmptyState title="Receipt not found" help="No payment matched this receipt link."/></main>;
  const enrollment = first(payment.enrollment);
  const student = first(enrollment?.student ?? null);
  const batch = first(enrollment?.batch ?? null);
  const course = first(enrollment?.course ?? null);
  const approved = payment.status === "approved";
  const receiptDate = payment.reviewed_at || payment.submitted_at;
  const branches = batch?.branch === "satpai" ? "Satpai, beside Government College, Netrokona" : batch?.branch === "muktarpara" ? "Muktarpara, Netrokona" : "Online";
  return <main className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
    <div className="no-print"><div className="flex flex-wrap items-center justify-between gap-3"><Link to="/admin/payments" className="ds-button ds-button-secondary"><ArrowLeft size={18}/>Back</Link>{approved && <Button onClick={printReceipt}><Printer size={18}/>Print</Button>}</div>{approved && <p className="mt-2 text-xs text-[var(--text-muted)] sm:hidden">On phones choose Print or Save as PDF in the browser menu.</p>}</div>
    {!approved ? <Card className="receipt-print-sheet text-center"><h1 className="text-xl font-semibold">This payment is not approved yet</h1></Card> : <article className="receipt-print-sheet space-y-5 rounded-xl border border-[var(--border-strong)] bg-white p-5 text-black shadow-sm sm:p-8">
      <header className="border-b-2 border-black pb-4 text-center"><h1 className="text-2xl font-bold">Binary Academy</h1><p className="mt-1 text-sm">Muktarpara, Netrokona · Satpai (beside Government College), Netrokona</p><h2 className="mt-4 text-xl font-semibold">Payment receipt</h2></header>
      <div className="flex justify-between gap-4 text-sm"><p><span className="font-semibold">Receipt no.</span> <span className="font-mono">{payment.id.slice(0,8).toUpperCase()}</span></p><p><span className="font-semibold">Date:</span> {formatDate(receiptDate)}</p></div>
      <section className="grid gap-2 border-b border-black pb-4 text-sm sm:grid-cols-2"><p><strong>Student:</strong> {student?.full_name || "—"}</p><p><strong>Student code:</strong> {student?.student_code || "—"}</p><p><strong>Phone:</strong> {student?.phone || "—"}</p><p><strong>Course:</strong> {course?.name || "—"}</p><p><strong>Batch:</strong> {batch?.name || "—"}</p><p><strong>Branch:</strong> {branches}</p></section>
      <div className="receipt-amount-box flex items-center justify-between gap-3 border-2 border-black bg-slate-100 p-4"><span className="text-sm font-semibold">Amount paid</span><strong className="text-2xl">৳{Number(payment.amount).toLocaleString("en-US")}</strong></div>
      <dl className="grid gap-2 text-sm sm:grid-cols-2"><div><dt className="font-semibold">Method</dt><dd>{methods[payment.method]}</dd></div><div><dt className="font-semibold">TrxID</dt><dd className="break-all">{payment.trx_id || "—"}</dd></div><div><dt className="font-semibold">Remaining due</dt><dd>{balance ? `৳${Number(balance.due).toLocaleString("en-US")}` : "—"}</dd></div></dl>
      <footer className="border-t border-black pt-4 text-center text-sm font-semibold">Thank you for learning with Binary Academy</footer>
    </article>}
  </main>;
}
