import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer, ShieldCheck, AlertCircle } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, EmptyState, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type MaybeArray<T> = T | T[] | null;
type Related = { id?: string; total_fee?: number; discount?: number; student?: MaybeArray<{ full_name: string; phone: string; student_code: string | null }>; batch?: MaybeArray<{ name: string; branch: string | null }>; course?: MaybeArray<{ name: string }> };
type Payment = { id: string; amount: number; method: "bkash" | "nagad" | "cash"; trx_id: string | null; status: string; submitted_at: string; reviewed_at: string | null; enrollment: MaybeArray<Related> };
type Balance = { payable: number; paid: number; due: number };

const first = <T,>(value: MaybeArray<T>): T | null => Array.isArray(value) ? value[0] ?? null : value;
const formatDate = (value: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "long", year: "numeric" }).format(new Date(value));
const formatTime = (value: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date(value));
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

  if (authLoading) return <main className="mx-auto max-w-3xl space-y-6 px-4 py-8"><Skeleton className="h-12 w-40 rounded-xl"/><Skeleton className="h-[600px] w-full rounded-[2.5rem]"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;
  if (loading) return <main className="mx-auto max-w-3xl space-y-6 px-4 py-8"><Skeleton className="h-12 w-40 rounded-xl"/><Skeleton className="h-[600px] w-full rounded-[2.5rem]"/></main>;
  if (error) return <main className="mx-auto max-w-3xl p-4 py-24 bg-white rounded-[3rem] shadow-sm"><EmptyState title="Could not load receipt" help={error} action={<Button variant="secondary" onClick={() => void load()}>Retry</Button>}/></main>;
  if (!payment) return <main className="mx-auto max-w-3xl p-4 py-24 bg-white rounded-[3rem] shadow-sm"><EmptyState title="Receipt not found" help="No payment matched this receipt link."/></main>;

  const enrollment = first(payment.enrollment);
  const student = first(enrollment?.student ?? null);
  const batch = first(enrollment?.batch ?? null);
  const course = first(enrollment?.course ?? null);
  const approved = payment.status === "approved";
  const receiptDate = payment.reviewed_at || payment.submitted_at;
  const branchName = batch?.branch === "satpai" ? "Satpai, beside Govt. College" : batch?.branch === "muktarpara" ? "Muktarpara" : "Online";

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8 min-h-screen bg-slate-50/50 pb-24">
      
      {/* Navigation & Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <Link to="/admin/payments" className="flex items-center gap-2 h-12 px-6 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors shadow-sm">
          <ArrowLeft size={18} strokeWidth={2.5} /> Back
        </Link>
        {approved && (
          <button onClick={printReceipt} className="flex items-center gap-2 h-12 px-6 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-sm font-bold transition-all shadow-md">
            <Printer size={18} strokeWidth={2.5} /> Print Receipt
          </button>
        )}
      </div>
      
      {/* Print Hint for Mobile */}
      {approved && <p className="no-print text-xs font-bold text-slate-400 uppercase tracking-widest text-center sm:hidden">On phones, choose 'Save as PDF' in the browser menu.</p>}

      {!approved ? (
        <div className="receipt-print-sheet py-24 flex flex-col items-center justify-center text-center bg-white border border-slate-100 rounded-[2.5rem] shadow-sm">
          <div className="h-16 w-16 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mb-4">
             <AlertCircle size={32} strokeWidth={2.5}/>
          </div>
          <h1 className="text-2xl font-black text-slate-900">Payment Pending Approval</h1>
          <p className="text-sm font-bold text-slate-500 mt-2">Receipts are generated only after administrative approval.</p>
        </div>
      ) : (
        
        /* Premium Receipt Card */
        <article className="receipt-print-sheet relative overflow-hidden rounded-[2.5rem] border border-slate-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] z-0">
          
          {/* Subtle Graphic Element */}
          <div className="absolute top-0 right-0 h-64 w-64 rounded-bl-[100%] bg-slate-50/50 -z-10 border-b border-l border-slate-100/50" />

          {/* PAID Watermark Seal */}
          <div className="absolute top-[40%] left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 pointer-events-none z-0 opacity-[0.07] sm:opacity-[0.05] select-none">
            <div className="border-[8px] sm:border-[12px] border-emerald-500 rounded-[2rem] px-8 sm:px-12 py-2 sm:py-4 flex items-center justify-center">
              <span className="text-[5rem] sm:text-[8rem] font-black uppercase tracking-widest text-emerald-500 leading-none">
                PAID
              </span>
            </div>
          </div>

          {/* Header Section */}
          <header className="p-8 sm:p-10 pb-8 border-b border-slate-100 flex flex-col items-center text-center relative z-10">
            <div className="h-16 w-16 bg-slate-900 rounded-2xl flex items-center justify-center text-white mb-4 shadow-md shadow-slate-900/20">
               <ShieldCheck size={32} strokeWidth={2.5}/>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900">Binary Academy</h1>
            <p className="mt-1.5 text-xs font-bold uppercase tracking-widest text-slate-400">Muktarpara · Satpai</p>
            
            <div className="mt-8 pt-8 w-full border-t border-slate-50 flex items-center justify-between text-left">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Receipt No.</p>
                <p className="text-lg font-black text-slate-900 tracking-wider font-mono">{payment.id.slice(0,8).toUpperCase()}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Date</p>
                <p className="text-sm font-bold text-slate-700">{formatDate(receiptDate)}</p>
                <p className="text-xs font-bold text-slate-500 mt-0.5">{formatTime(receiptDate)}</p>
              </div>
            </div>
          </header>

          {/* Student & Course Details */}
          <section className="p-8 sm:p-10 grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-10 relative z-10">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Student Name</p>
              <p className="text-base font-black text-slate-900">{student?.full_name || "—"}</p>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Student Code</p>
              <p className="text-sm font-bold text-slate-700">{student?.student_code || "—"}</p>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Phone Number</p>
              <p className="text-sm font-bold text-slate-700">{student?.phone || "—"}</p>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Branch</p>
              <p className="text-sm font-bold text-slate-700">{branchName}</p>
            </div>
            <div className="sm:col-span-2 bg-slate-50/80 backdrop-blur-sm rounded-2xl p-5 border border-slate-100">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Course & Batch</p>
              <p className="text-base font-black text-slate-900">{course?.name || "—"} <span className="text-slate-500 font-bold mx-2">·</span> {batch?.name || "—"}</p>
            </div>
          </section>

          {/* The Financial Block */}
          <div className="mx-8 sm:mx-10 bg-slate-900 text-white rounded-[2rem] p-8 shadow-xl shadow-slate-900/10 relative z-10">
            
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 block">Amount Paid</span>
                <strong className="text-5xl font-black tracking-tighter">৳{Number(payment.amount).toLocaleString("en-US")}</strong>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 block">Payment Method</span>
                <span className="inline-flex items-center px-4 py-2 rounded-xl bg-white/10 text-sm font-black tracking-widest uppercase border border-white/20">
                  {methods[payment.method]}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 pt-6 border-t border-white/10">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Transaction ID</span>
                <span className="text-sm font-bold text-slate-300 font-mono tracking-wider break-all">{payment.trx_id || "—"}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Remaining Due</span>
                <span className={`text-lg font-black tracking-tight ${balance?.due && balance.due > 0 ? 'text-amber-400' : 'text-slate-300'}`}>
                  {balance ? `৳${Number(balance.due).toLocaleString("en-US")}` : "—"}
                </span>
              </div>
            </div>

          </div>

          {/* Footer */}
          <footer className="p-8 mt-4 text-center relative z-10">
            <p className="text-xs font-black uppercase tracking-widest text-slate-400">Thank you for learning with</p>
            <p className="text-sm font-black text-slate-900 mt-1">Binary Academy</p>
          </footer>

        </article>
      )}
    </main>
  );
}