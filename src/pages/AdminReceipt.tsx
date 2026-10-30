import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { LoaderCircle, Printer } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import { supabase } from "@/lib/supabase";

type Payment = { id: string; enrollment_id: string; amount: number; method: "cash" | "bkash" | "nagad"; trx_id: string | null; status: string; submitted_at: string };
type Enrollment = { id: string; student_id: string; batch_id: string; course_id: string };
type ReceiptData = { payment: Payment; studentName: string; phone: string; course: string; batch: string; due: number };
const methodLabels = { cash: "Cash", bkash: "bKash", nagad: "Nagad" };

export default function AdminReceipt() {
  const { paymentId } = useParams();
  const { user, profile, loading: authLoading } = useAuth();
  const [data, setData] = useState<ReceiptData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!paymentId || profile?.role !== "admin") return;
    let active = true;
    const load = async () => {
      setLoading(true); setError("");
      const { data: paymentRow, error: paymentError } = await supabase.from("payments").select("id, enrollment_id, amount, method, trx_id, status, submitted_at").eq("id", paymentId).single();
      if (paymentError || !paymentRow) { if (active) { setError("Could not load this receipt."); setLoading(false); } return; }
      const payment = paymentRow as Payment;
      if (payment.status !== "approved") { if (active) { setError("Receipts are available only for approved payments."); setLoading(false); } return; }
      const { data: enrollmentRow, error: enrollmentError } = await supabase.from("enrollments").select("id, student_id, batch_id, course_id").eq("id", payment.enrollment_id).single();
      if (enrollmentError || !enrollmentRow) { if (active) { setError("Could not load receipt details."); setLoading(false); } return; }
      const enrollment = enrollmentRow as Enrollment;
      const [studentResult, batchResult, courseResult, balanceResult] = await Promise.all([
        supabase.from("students").select("full_name, phone").eq("id", enrollment.student_id).single(),
        supabase.from("batches").select("name").eq("id", enrollment.batch_id).single(),
        supabase.from("courses").select("name").eq("id", enrollment.course_id).single(),
        supabase.from("enrollment_balances").select("due").eq("enrollment_id", enrollment.id).single(),
      ]);
      if (studentResult.error || batchResult.error || courseResult.error || balanceResult.error) { if (active) { setError("Could not load receipt details."); setLoading(false); } return; }
      if (active) {
        setData({ payment, studentName: studentResult.data.full_name, phone: studentResult.data.phone, batch: batchResult.data.name, course: courseResult.data.name, due: Number(balanceResult.data.due) });
        setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [paymentId, profile?.role]);

  if (authLoading) return <main className="grid min-h-screen place-items-center"><LoaderCircle className="animate-spin text-blue-600"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;
  if (loading) return <main className="min-h-screen bg-[var(--page-background)]"><AdminNavigation/><div className="mx-auto grid min-h-screen max-w-5xl place-items-center gap-2 text-[14px] text-[var(--text-secondary)]"><LoaderCircle className="animate-spin text-[var(--accent-600)]"/>Loading receipt…</div></main>;
  if (error || !data) return <main className="min-h-screen bg-[var(--page-background)]"><AdminNavigation/><div className="mx-auto grid min-h-screen max-w-5xl place-items-center p-5"><div className="rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-5 text-center text-[14px] text-[var(--status-danger-text)]">{error || "Receipt not found."}</div></div></main>;

  const { payment } = data;
  return <main className="min-h-screen bg-slate-100 px-4 py-8 print:min-h-0 print:bg-white print:p-0"><AdminNavigation/><div className="no-print mx-auto mb-4 flex max-w-3xl justify-end"><button onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700"><Printer size={20}/>Print</button></div><article className="receipt-print-sheet mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"><header className="border-b-2 border-blue-600 pb-5 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-600 text-xl font-black text-white">B</div><h1 className="mt-3 text-2xl font-extrabold tracking-tight">Binary Academy</h1><p className="mt-1 text-sm text-slate-500">Payment Receipt</p></header><div className="mt-6 flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Receipt number</p><p className="mt-1 font-mono text-lg font-bold">{payment.id.slice(0, 8).toUpperCase()}</p></div><div className="text-left sm:text-right"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Date</p><p className="mt-1 text-sm font-semibold">{new Date(payment.submitted_at).toLocaleDateString()}</p></div></div><section className="mt-7 rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Received from</p><p className="mt-2 break-words text-lg font-bold">{data.studentName}</p><p className="mt-1 text-sm text-slate-600">{data.phone}</p></section><dl className="mt-6 divide-y divide-slate-200">{[["Course", data.course], ["Batch", data.batch], ["Method", methodLabels[payment.method]], ["TrxID", payment.trx_id || "—"], ["Remaining due", `৳${data.due.toLocaleString()}`]].map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-3 text-sm"><dt className="text-slate-500">{label}</dt><dd className="break-all text-right font-semibold text-slate-800">{value}</dd></div>)}</dl><div className="mt-5 flex items-end justify-between gap-3 border-t-2 border-slate-900 py-4"><span className="font-bold">Amount paid</span><span className="text-2xl font-extrabold text-blue-700">৳{Number(payment.amount).toLocaleString()}</span></div><footer className="mt-8 border-t border-slate-200 pt-5 text-center"><p className="font-semibold text-slate-700">Thank you for learning with Binary Academy</p><p className="mt-2 text-xs text-slate-400">This is a computer-generated receipt.</p></footer></article></main>;
}
