import { useState } from "react";
import { AlertCircle, LoaderCircle, X } from "lucide-react";
import { useStudentPortal, type StudentPortalEnrollment } from "@/student/StudentPortal";
import { Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

const PAYMENT_NUMBERS = { bkash: "01XXXXXXXXX", nagad: "01XXXXXXXXX" };
type Method = "bkash" | "nagad" | "";

export default function StudentFees() {
  const { data, error, loading, reload } = useStudentPortal();
  const [paymentEnrollment, setPaymentEnrollment] = useState<StudentPortalEnrollment | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>("");
  const [trxId, setTrxId] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  if (loading) return <main className="student-theme mx-auto max-w-5xl space-y-4 px-4 py-5"><Skeleton className="h-16 w-1/2 rounded-2xl"/><Skeleton className="h-40 rounded-2xl"/><Skeleton className="h-40 rounded-2xl"/></main>;
  if (error) return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>{error}</span><button onClick={() => void reload()} className="min-h-11 px-2 font-bold underline">Retry</button></div>;

  const openPayment = (enrollment: StudentPortalEnrollment) => { setPaymentEnrollment(enrollment); setAmount(""); setMethod(""); setTrxId(""); setFormError(""); setSubmitMessage(""); };
  const closePayment = () => { if (!saving) setPaymentEnrollment(null); };
  const submitPayment = async () => {
    setFormError("");
    const parsedAmount = Number(amount);
    const normalizedTrxId = trxId.trim().toUpperCase();
    if (!paymentEnrollment) return;
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) { setFormError("Amount must be greater than zero."); return; }
    if (parsedAmount > paymentEnrollment.due) { setFormError("Amount cannot exceed the current due."); return; }
    if (!method) { setFormError("Select a payment method."); return; }
    if (!/^[A-Z0-9]{6,}$/.test(normalizedTrxId)) { setFormError("TrxID must be at least 6 letters and numbers."); return; }
    setSaving(true);
    const { error: insertError } = await supabase.from("payments").insert({ enrollment_id: paymentEnrollment.id, amount: parsedAmount, method, trx_id: normalizedTrxId, status: "pending" });
    if (insertError) {
      setFormError(insertError.code === "23505" ? "This TrxID has already been used. Check the number or contact the academy." : "Could not submit your payment. Please try again.");
      setSaving(false); return;
    }
    setPaymentEnrollment(null);
    setSubmitMessage("Submitted. We will verify it soon.");
    setSaving(false);
    await reload();
  };

  return <><header className="mb-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Student portal</p><h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-bold sm:text-3xl">Fees <span className="text-sm font-medium text-slate-400">ফি</span></h1><p className="mt-2 text-sm text-slate-600">View balances and submit payments for your enrollments.</p></header>
    {submitMessage && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{submitMessage}</p>}
    {data.enrollments.length === 0 ? <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center text-sm text-slate-600">No enrollment history yet.</section> : <div className="space-y-4">{data.enrollments.map(enrollment => {
      const history = data.payments.filter(payment => payment.enrollment_id === enrollment.id);
      return <article key={enrollment.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-slate-900"><div className="border-b border-slate-100 p-4 dark:border-white/10 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">{enrollment.courseName}</p><h2 className="mt-1 break-words text-lg font-bold text-slate-900 dark:text-white">{enrollment.batchName}</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-300">{enrollment.branch ? branchLabels[enrollment.branch] : "—"}{enrollment.classTime ? ` · ${enrollment.classTime}` : ""}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-600 dark:bg-white/10 dark:text-slate-200">{enrollment.status}</span></div><div className="mt-4 grid grid-cols-3 gap-2"><Amount label="Payable" value={enrollment.payable}/><Amount label="Paid" value={enrollment.paid}/><Amount label="Due" value={enrollment.due} due/></div>{enrollment.due > 0 && <button onClick={() => openPayment(enrollment)} className="mt-4 min-h-11 w-full rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700">Submit a payment · ৳{enrollment.due.toLocaleString()}</button>}</div><div className="p-4 sm:p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-slate-900 dark:text-white">Payment history</h3><p className="text-xs text-slate-500 dark:text-slate-300">Pending payments are counted after the academy verifies them.</p></div>{history.length === 0 ? <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-300">No payment history yet.</div> : <div className="space-y-2">{history.map(payment => <article key={payment.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold text-slate-900 dark:text-white">৳{Number(payment.amount).toLocaleString()}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{methodNames[payment.method]} · {payment.trx_id || "—"}</p></div><PaymentStatus status={payment.status}/></div><p className="mt-2 text-xs text-slate-500 dark:text-slate-300">{new Date(payment.submitted_at).toLocaleString("en-US", { timeZone: "Asia/Dhaka" })}</p>{payment.status === "rejected" && payment.note && <p className="mt-2 break-words rounded-lg border border-red-100 bg-red-50 p-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"><span className="font-bold">Reason:</span> {payment.note}</p>}</article>)}</div>}</div></article>;
    })}</div>}

    {paymentEnrollment && <div className="fixed inset-0 z-40 flex items-stretch justify-center bg-white md:items-center md:bg-slate-950/40 md:p-5"><section role="dialog" aria-modal="true" aria-labelledby="payment-title" className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white md:h-auto md:max-h-[92dvh] md:max-w-lg md:rounded-3xl"><header className="flex items-center justify-between border-b px-4 py-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6"><div><h2 id="payment-title" className="text-xl font-bold">Submit Payment</h2><p className="mt-1 text-sm text-slate-500">{paymentEnrollment.batchName}</p></div><button onClick={closePayment} aria-label="Close" className="grid min-h-11 min-w-11 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"><X size={19}/></button></header><div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"><div className="rounded-xl border border-blue-100 bg-blue-50 p-3"><p className="text-sm font-semibold text-blue-950">Send money to the academy’s bKash/Nagad number, then enter the TrxID below.</p><div className="mt-3 grid grid-cols-2 gap-2 text-sm"><div className="rounded-lg bg-white p-2.5"><p className="text-xs text-slate-500">bKash</p><p className="mt-1 font-bold">{PAYMENT_NUMBERS.bkash}</p></div><div className="rounded-lg bg-white p-2.5"><p className="text-xs text-slate-500">Nagad</p><p className="mt-1 font-bold">{PAYMENT_NUMBERS.nagad}</p></div></div></div><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Current due</p><p className="mt-1 font-bold text-red-700">৳{paymentEnrollment.due.toLocaleString()}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Payment amount</p><input type="number" inputMode="decimal" min="0.01" max={paymentEnrollment.due} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-base font-bold outline-none focus:border-blue-500" placeholder="0.00"/></div></div><div><FieldLabel>Method</FieldLabel><select required value={method} onChange={e => setMethod(e.target.value as Method)} className="form-input"><option value="">Select a method</option><option value="bkash">bKash</option><option value="nagad">Nagad</option></select></div><div><FieldLabel>TrxID</FieldLabel><input autoCapitalize="characters" autoComplete="off" value={trxId} onChange={e => setTrxId(e.target.value.toUpperCase())} className="form-input" placeholder="Enter transaction ID"/><p className="mt-1 text-xs text-slate-500">Letters and numbers only, at least 6 characters.</p></div>{formError && <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0"/><span>{formError}</span></p>}</div><footer className="flex gap-3 border-t bg-white px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-6"><button onClick={closePayment} disabled={saving} className="min-h-11 flex-1 rounded-xl border text-base font-semibold">Cancel</button><button onClick={() => void submitPayment()} disabled={saving} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 text-base font-bold text-white disabled:opacity-50">{saving && <LoaderCircle size={17} className="animate-spin"/>}{saving ? "Submitting…" : "Submit payment"}</button></footer></section></div>}
  </>;
}

const branchLabels = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const methodNames = { bkash: "bKash", nagad: "Nagad", cash: "Cash" };
function FieldLabel({ children }: { children: string }) { return <label className="mb-1.5 block text-sm font-semibold text-slate-700">{children}</label>; }
function Amount({ label, value, due = false }: { label: string; value: number; due?: boolean }) { return <div className={`min-w-0 rounded-xl border p-3 ${due && value > 0 ? "border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10" : "border-slate-100 bg-slate-50 dark:border-white/10 dark:bg-white/5"}`}><p className="text-xs text-slate-500 dark:text-slate-300">{label}</p><p className={`mt-1 break-words font-bold ${due && value > 0 ? "text-red-700 dark:text-red-300" : "text-slate-800 dark:text-white"}`}>৳{value.toLocaleString()}</p></div>; }
function PaymentStatus({ status }: { status: "pending" | "approved" | "rejected" }) { const styles = { pending: "bg-yellow-100 text-yellow-800", approved: "bg-emerald-100 text-emerald-800", rejected: "bg-red-100 text-red-800" }; const labels = { pending: "Pending", approved: "Approved", rejected: "Rejected" }; return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${styles[status]}`}>{labels[status]}</span>; }
