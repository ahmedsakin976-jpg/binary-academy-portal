import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeftRight, Check, Plus, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, ResponsiveList, Select, Skeleton, StatCard, Textarea } from "@/components/design-system";
import { showSuccess } from "@/utils/toast";

type Branch = "muktarpara" | "satpai" | "online";
type EnrollmentStatus = "active" | "completed" | "dropped";
type PaymentStatus = "pending" | "approved" | "rejected";
type Method = "cash" | "bkash" | "nagad";
type Course = { id: string; name: string; fee: number };
type Batch = { id: string; name: string; branch: Branch | null; course_id: string; is_active: boolean };
type Enrollment = { id: string; batch_id: string; course_id: string; total_fee: number; discount: number; status: EnrollmentStatus; enrolled_on: string | null };
type Balance = { enrollment_id: string; payable: number; paid: number; due: number };
type Payment = { id: string; enrollment_id: string; amount: number; method: Method; trx_id: string | null; status: PaymentStatus; submitted_at: string; note: string | null };
type TransferPreview = { student: string; student_code: string; from_batch: string; from_branch: string; to_batch: string; to_branch: string; can_move: boolean; problems: string[]; attendance_records_staying_in_old_batch: number; open_quizzes_in_old_batch_student_will_lose: number; materials_student_will_lose_access_to: number; fees_changed: boolean };
type TransferHistory = { moved_at: string; from_batch: string; to_batch: string; reason: string };
const branchLabels: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const transferDate = (value: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));
const statusLabels: Record<EnrollmentStatus, string> = { active: "Active", completed: "Completed", dropped: "Dropped" };
const paymentStatusColors: Record<PaymentStatus, string> = { pending: "bg-amber-50 text-amber-800", approved: "bg-emerald-50 text-emerald-700", rejected: "bg-red-50 text-red-700" };
const methodLabels: Record<Method, string> = { cash: "Cash", bkash: "bKash", nagad: "Nagad" };

export default function StudentEnrollments({ studentId, studentBranch, onTransferred }: { studentId: string; studentBranch: Branch | null; onTransferred?: () => void }) {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [batchId, setBatchId] = useState("");
  const [totalFee, setTotalFee] = useState("");
  const [discount, setDiscount] = useState("0");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [warning, setWarning] = useState("");
  const [recordingId, setRecordingId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [method, setMethod] = useState<Method>("cash");
  const [trxId, setTrxId] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [transferEnrollment, setTransferEnrollment] = useState<Enrollment | null>(null);
  const [transferBatchId, setTransferBatchId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [transferPreview, setTransferPreview] = useState<TransferPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [transferError, setTransferError] = useState("");
  const [transferSaving, setTransferSaving] = useState(false);
  const [transferHistory, setTransferHistory] = useState<TransferHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [courseResult, batchResult, enrollmentResult] = await Promise.all([
      supabase.from("courses").select("id, name, fee").order("name"),
      supabase.from("batches").select("id, name, branch, course_id, is_active"),
      supabase.from("enrollments").select("id, batch_id, course_id, total_fee, discount, status, enrolled_on").eq("student_id", studentId).order("enrolled_on", { ascending: false }),
    ]);
    if (courseResult.error || batchResult.error || enrollmentResult.error) { setError("Could not load enrollments and payment details."); setLoading(false); return; }
    const enrollmentRows = (enrollmentResult.data ?? []) as Enrollment[];
    const enrollmentIds = enrollmentRows.map(row => row.id);
    let balanceRows: Balance[] = [];
    let paymentRows: Payment[] = [];
    if (enrollmentIds.length) {
      const [balanceResult, paymentResult] = await Promise.all([
        supabase.from("enrollment_balances").select("enrollment_id, payable, paid, due").in("enrollment_id", enrollmentIds),
        supabase.from("payments").select("id, enrollment_id, amount, method, trx_id, status, submitted_at, note").in("enrollment_id", enrollmentIds).order("submitted_at", { ascending: false }),
      ]);
      if (balanceResult.error || paymentResult.error) { setError("Could not load balances or payment history."); setLoading(false); return; }
      balanceRows = (balanceResult.data ?? []) as Balance[];
      paymentRows = (paymentResult.data ?? []) as Payment[];
    }
    setCourses((courseResult.data ?? []) as Course[]);
    setBatches((batchResult.data ?? []) as Batch[]);
    setEnrollments(enrollmentRows);
    setBalances(balanceRows);
    setPayments(paymentRows);
    setLoading(false);
  }, [studentId]);
  useEffect(() => { void load(); }, [load]);
  const loadTransferHistory = useCallback(async () => {
    setHistoryLoading(true); setHistoryError("");
    const { data, error: historyIssue } = await supabase.rpc("admin_student_transfers", { p_student_id: studentId });
    if (historyIssue) setHistoryError(historyIssue.message);
    else setTransferHistory((data ?? []) as TransferHistory[]);
    setHistoryLoading(false);
  }, [studentId]);
  useEffect(() => { void loadTransferHistory(); }, [loadTransferHistory]);
  const loadTransferPreview = async (enrollment: Enrollment, newBatchId: string) => {
    setTransferBatchId(newBatchId); setTransferPreview(null); setTransferError("");
    if (!newBatchId) return;
    setPreviewLoading(true);
    const { data, error: previewIssue } = await supabase.rpc("admin_transfer_preview", { p_enrollment_id: enrollment.id, p_new_batch_id: newBatchId });
    if (previewIssue) setTransferError(previewIssue.message);
    else setTransferPreview(data as TransferPreview);
    setPreviewLoading(false);
  };
  const beginTransfer = (enrollment: Enrollment) => {
    setTransferEnrollment(enrollment); setTransferBatchId(""); setTransferReason(""); setTransferPreview(null); setTransferError("");
  };
  const moveStudent = async () => {
    if (!transferEnrollment || !transferBatchId || transferReason.trim().length < 3 || !transferPreview?.can_move) return;
    setTransferSaving(true); setTransferError("");
    const { error: moveIssue } = await supabase.rpc("admin_transfer_student", { p_enrollment_id: transferEnrollment.id, p_new_batch_id: transferBatchId, p_reason: transferReason.trim() });
    if (moveIssue) { setTransferError(moveIssue.message); setTransferSaving(false); return; }
    setTransferEnrollment(null); setTransferSaving(false); showSuccess("Student moved to the new batch.");
    await Promise.all([load(), loadTransferHistory()]);
    onTransferred?.();
  };

  const activeBatches = useMemo(() => batches.filter(batch => batch.is_active), [batches]);
  const selectedBatch = activeBatches.find(batch => batch.id === batchId);
  const payable = (Number(totalFee) || 0) - (Number(discount) || 0);
  const getBatch = (id: string) => batches.find(batch => batch.id === id);
  const getCourse = (id: string) => courses.find(course => course.id === id);
  const getBalance = (id: string) => balances.find(balance => balance.enrollment_id === id);

  const updateStatus = async (enrollment: Enrollment, status: EnrollmentStatus) => {
    setUpdatingId(enrollment.id); setError("");
    if (status === "active" && enrollment.status !== "active") {
      const { data: duplicate, error: duplicateError } = await supabase.from("enrollments").select("id").eq("student_id", studentId).eq("batch_id", enrollment.batch_id).eq("status", "active").neq("id", enrollment.id).limit(1).maybeSingle();
      if (duplicateError || duplicate) { setError(duplicateError ? "Could not verify existing enrollments." : "An active enrollment already exists for this student and batch."); setUpdatingId(""); return; }
    }
    const { error: updateError } = await supabase.from("enrollments").update({ status }).eq("id", enrollment.id);
    if (updateError) setError("Could not update enrollment status.");
    else setEnrollments(rows => rows.map(row => row.id === enrollment.id ? { ...row, status } : row));
    setUpdatingId("");
  };

  const saveEnrollment = async () => {
    setFormError("");
    const amount = Number(totalFee);
    const discountAmount = Number(discount);
    if (!selectedBatch) { setFormError("Select an active batch."); return; }
    if (!Number.isFinite(amount) || amount <= 0) { setFormError("Total fee must be greater than zero."); return; }
    if (!Number.isFinite(discountAmount) || discountAmount < 0 || discountAmount > amount) { setFormError("Discount cannot be negative or greater than total fee."); return; }
    setSaving(true);
    const { data: duplicate, error: duplicateError } = await supabase.from("enrollments").select("id").eq("student_id", studentId).eq("batch_id", selectedBatch.id).eq("status", "active").limit(1).maybeSingle();
    if (duplicateError) { setFormError("Could not verify existing enrollments."); setSaving(false); return; }
    if (duplicate) { setFormError("This student already has an active enrollment in this batch."); setSaving(false); return; }
    const { error: insertError } = await supabase.from("enrollments").insert({ student_id: studentId, batch_id: selectedBatch.id, course_id: selectedBatch.course_id, total_fee: amount, discount: discountAmount, status: "active", enrolled_on: new Date().toISOString().slice(0, 10) });
    if (insertError) { setFormError("Could not save this enrollment. Please try again."); setSaving(false); return; }
    setFormOpen(false); setBatchId(""); setTotalFee(""); setDiscount("0"); setSaving(false); await load();
  };

  const beginPayment = (enrollmentId: string) => { setRecordingId(recordingId === enrollmentId ? "" : enrollmentId); setPaymentAmount(""); setMethod("cash"); setTrxId(""); setPaymentNote(""); setPaymentError(""); };
  const savePayment = async (enrollment: Enrollment) => {
    setPaymentError("");
    const amount = Number(paymentAmount);
    const balance = getBalance(enrollment.id);
    if (!Number.isFinite(amount) || amount <= 0) { setPaymentError("Amount must be greater than zero."); return; }
    if (!balance || amount > Number(balance.due)) { setPaymentError("Amount cannot exceed the current due."); return; }
    if (method !== "cash" && !trxId.trim()) { setPaymentError("TrxID is required for bKash and Nagad payments."); return; }
    if (!user) { setPaymentError("Could not identify the current admin."); return; }
    setPaymentSaving(true);
    const { error: insertError } = await supabase.from("payments").insert({ enrollment_id: enrollment.id, amount, method, trx_id: method === "cash" ? null : trxId.trim(), status: "approved", reviewed_by: user.id, reviewed_at: new Date().toISOString(), note: paymentNote.trim() || null });
    if (insertError) { setPaymentError(insertError.code === "23505" ? "This TrxID has already been used" : "Could not record this payment. Please try again."); setPaymentSaving(false); return; }
    setRecordingId(""); setPaymentSaving(false); await load();
  };

  return (
    <section className="border-t border-slate-200 pt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold">Enrollments</h3>
          <p className="text-xs text-slate-500">Manage this student's course batches.</p>
        </div>
        <button type="button" onClick={() => { setFormOpen(!formOpen); setFormError(""); setWarning(""); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-200 px-3 text-sm font-bold text-blue-700 hover:bg-blue-50"><Plus size={16}/>{formOpen ? "Cancel" : "Enroll in Batch"}</button>
      </div>
      {error && <div role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0"/><span>{error}</span><button type="button" onClick={() => void load()} className="ml-auto min-h-11 underline">Retry</button></div>}
      {formOpen && <div className="mb-4 space-y-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-3 sm:p-4">
        <div>
          <label className="mb-1.5 block text-sm font-semibold">Active batch</label>
          <select value={batchId} onChange={e => { const id = e.target.value; setBatchId(id); const batch = activeBatches.find(row => row.id === id); const course = batch && courses.find(row => row.id === batch.course_id); setTotalFee(course ? String(course.fee) : ""); setWarning(batch && studentBranch && batch.branch && studentBranch !== batch.branch ? `Student's branch (${branchLabels[studentBranch]}) differs from batch branch (${branchLabels[batch.branch]})` : ""); setFormError(""); }} className="form-input"><option value="">Choose a batch</option>{activeBatches.map(batch => <option key={batch.id} value={batch.id}>{batch.name} · {batch.branch ? branchLabels[batch.branch] : "Branch not set"}</option>)}</select>
        </div>
        {warning && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{warning}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">Total fee</label>
            <input type="number" inputMode="decimal" min="0.01" step="0.01" value={totalFee} onChange={e => setTotalFee(e.target.value)} className="form-input" placeholder="0.00"/>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">Discount</label>
            <input type="number" inputMode="decimal" min="0" step="0.01" value={discount} onChange={e => setDiscount(e.target.value)} className="form-input"/>
          </div>
        </div>
        <div className="rounded-xl border border-blue-100 bg-white px-3 py-2.5">
          <p className="text-xs font-medium text-slate-500">Payable amount</p>
          <p className="text-lg font-bold text-blue-700">৳{payable.toLocaleString()}</p>
        </div>
        {formError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{formError}</p>}
        <button type="button" onClick={() => void saveEnrollment()} disabled={saving || !activeBatches.length} className="min-h-11 w-full rounded-xl bg-blue-600 px-4 text-base font-bold text-white disabled:opacity-60">{saving ? "Saving enrollment…" : "Save enrollment"}</button>
        {!activeBatches.length && <p className="text-xs text-slate-500">There are no active batches available.</p>}
      </div>}
      {loading ? (
        <div className="space-y-3" role="status" aria-live="polite"><span className="sr-only">Loading</span>{[0,1,2].map(index => <div key={index} className="rounded-xl border border-slate-200 bg-white p-4"><Skeleton className="h-5 w-2/3"/><Skeleton className="mt-3 h-4 w-1/2"/><Skeleton className="mt-4 h-9 w-1/3"/></div>)}</div>
      ) : enrollments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">No enrollments yet.</div>
      ) : (
        <div className="space-y-3">
          {enrollments.map(enrollment => {
            const batch = getBatch(enrollment.batch_id);
            const course = getCourse(enrollment.course_id);
            const balance = getBalance(enrollment.id);
            const history = payments.filter(payment => payment.enrollment_id === enrollment.id);
            return (
              <article key={enrollment.id} className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{batch?.name ?? "Batch unavailable"}</p>
                    <p className="mt-1 text-sm text-slate-500">{course?.name ?? "Course unavailable"}{batch?.branch ? ` · ${branchLabels[batch.branch]}` : ""}</p>
                  </div>
                  <select aria-label="Enrollment status" disabled={updatingId === enrollment.id} value={enrollment.status} onChange={e => void updateStatus(enrollment, e.target.value as EnrollmentStatus)} className="min-h-11 max-w-32 rounded-xl border border-slate-200 bg-white px-2 text-sm font-semibold disabled:opacity-60">
                    {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-sm">
                  <span className="text-xs text-slate-500">Payable</span>
                  <span className="font-bold">৳{balance?.payable?.toLocaleString() ?? "—"}</span>
                  <span className="text-xs text-slate-500">Paid</span>
                  <span className="font-bold">৳{balance?.paid?.toLocaleString() ?? "—"}</span>
                  <span className="text-xs text-slate-500">Due</span>
                  <span className="font-bold">৳{balance?.due?.toLocaleString() ?? "—"}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">Enrolled {enrollment.enrolled_on || "—"}</p>
                {enrollment.status === "active" && <Button type="button" variant="secondary" className="mt-3 w-full" onClick={() => beginTransfer(enrollment)}><ArrowLeftRight size={17}/>Move to another batch</Button>}
                <button type="button" onClick={() => beginPayment(enrollment.id)} disabled={!balance || Number(balance.due) <= 0} className="mt-3 min-h-11 w-full rounded-xl border border-blue-200 text-sm font-bold text-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{recordingId === enrollment.id ? "Cancel payment" : "Record Payment"}</button>
                {recordingId === enrollment.id && <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-medium text-slate-500">Amount</label>
                      <input type="number" inputMode="decimal" min="0.01" max={balance?.due} step="0.01" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} className="form-input" placeholder="0.00"/>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-500">Method</label>
                      <select value={method} onChange={e => setMethod(e.target.value as Method)} className="form-input">
                        <option value="cash">Cash</option>
                        <option value="bkash">bKash</option>
                        <option value="nagad">Nagad</option>
                      </select>
                    </div>
                  </div>
                  {method !== "cash" && <div>
                    <label className="text-xs font-medium text-slate-500">TrxID</label>
                    <input value={trxId} onChange={e => setTrxId(e.target.value)} className="form-input" placeholder="Transaction ID"/>
                  </div>}
                  <div>
                    <label className="text-xs font-medium text-slate-500">Note</label>
                    <textarea value={paymentNote} onChange={e => setPaymentNote(e.target.value)} className="min-h-20 w-full rounded-xl border border-slate-200 bg-white p-3 text-base outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" placeholder="Optional note"/>
                  </div>
                  {paymentError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{paymentError}</p>}
                  <button type="button" disabled={paymentSaving} onClick={() => void savePayment(enrollment)} className="min-h-11 w-full rounded-xl bg-blue-600 text-base font-bold text-white disabled:opacity-50">{paymentSaving ? "Saving…" : "Save payment"}</button>
                </div>}
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <h4 className="mb-2 text-sm font-bold">Payment history</h4>
                  {history.length === 0 ? <p className="text-xs text-slate-500">No payments yet.</p> : <div className="space-y-2">{history.map(payment => {
                    return (
                      <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2.5">
                        <div className="min-w-0">
                          <p className="font-semibold">৳{Number(payment.amount).toLocaleString()} · {methodLabels[payment.method]}</p>
                          <p className="break-all text-xs text-slate-500">{payment.trx_id || "Cash"} · {new Date(payment.submitted_at).toLocaleDateString()}</p>
                          {payment.note && <p className="mt-1 break-words text-xs text-slate-500">{payment.note}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${paymentStatusColors[payment.status]}`}>{payment.status}</span>
                          {payment.status === "approved" && <Link to={`/admin/payments/${payment.id}/receipt`} className="inline-flex min-h-11 items-center rounded-lg border border-blue-200 px-2.5 text-xs font-bold text-blue-700">Receipt</Link>}
                        </div>
                      </div>
                    );
                  })}</div>}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <section className="mt-6 border-t border-slate-200 pt-5">
        <h3 className="font-bold">Batch history</h3>
        {historyLoading ? <div className="mt-3 space-y-2"><Skeleton className="h-16 w-full"/><Skeleton className="h-16 w-full"/></div> : historyError ? <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{historyError}<button type="button" onClick={() => void loadTransferHistory()} className="ml-3 min-h-11 underline">Retry</button></div> : transferHistory.length > 0 ? <ol className="mt-3 space-y-3 border-l-2 border-blue-100 pl-4">{transferHistory.map((item, index) => <li key={`${item.moved_at}-${index}`} className="relative rounded-xl bg-slate-50 p-3"><span className="absolute -left-[1.42rem] top-4 h-3 w-3 rounded-full border-2 border-white bg-blue-500"/><p className="text-xs font-semibold text-slate-500">{transferDate(item.moved_at)}</p><p className="mt-1 font-semibold">{item.from_batch} → {item.to_batch}</p><p className="mt-1 break-words text-sm text-slate-600">{item.reason}</p></li>)}</ol> : null}
      </section>
      <Modal open={!!transferEnrollment} onOpenChange={open => { if (!open && !transferSaving) setTransferEnrollment(null); }} title="Move to another batch" description="Preview the impact before moving this student." fullScreen footer={<><Button type="button" variant="secondary" disabled={transferSaving} onClick={() => setTransferEnrollment(null)}>Cancel</Button><Button type="button" loading={transferSaving} disabled={!transferPreview?.can_move || transferReason.trim().length < 3 || previewLoading} onClick={() => void moveStudent()}>Move student</Button></>}>
        <div className="space-y-4">
          <Select label="New batch" required value={transferBatchId} onChange={event => { if (transferEnrollment) void loadTransferPreview(transferEnrollment, event.target.value); }}>
            <option value="">Choose an active batch</option>{activeBatches.filter(batch => batch.course_id === transferEnrollment?.course_id && batch.id !== transferEnrollment?.batch_id).map(batch => <option key={batch.id} value={batch.id}>{batch.name} - {batch.branch ? branchLabels[batch.branch] : "Branch not set"}</option>)}
          </Select>
          <div><Textarea label="Reason" required minLength={3} value={transferReason} onChange={event => setTransferReason(event.target.value)} placeholder="Why is this student moving?"/><div className="mt-2 flex flex-wrap gap-2">{["Time clash", "Branch change", "Teacher/section preference", "Other"].map(value => <button key={value} type="button" onClick={() => setTransferReason(value)} className="min-h-10 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50">{value}</button>)}</div></div>
          {previewLoading ? <div className="space-y-3" aria-label="Loading transfer preview"><Skeleton className="h-24 w-full rounded-2xl"/><Skeleton className="h-20 w-full rounded-2xl"/></div> : transferError ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{transferError}<button type="button" onClick={() => transferEnrollment && void loadTransferPreview(transferEnrollment, transferBatchId)} className="ml-3 min-h-11 underline">Retry</button></div> : transferPreview && <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="break-words font-bold">{transferPreview.student} ({transferPreview.student_code}) : {transferPreview.from_batch} ({transferPreview.from_branch}) → {transferPreview.to_batch} ({transferPreview.to_branch})</p><div className="grid gap-2 text-xs text-slate-600"><p>{transferPreview.attendance_records_staying_in_old_batch} attendance records stay in the old batch</p><p>{transferPreview.open_quizzes_in_old_batch_student_will_lose} open quizzes will no longer be available</p><p>{transferPreview.materials_student_will_lose_access_to} materials will no longer be available</p></div><p className="rounded-lg bg-emerald-50 p-2 text-sm font-semibold text-emerald-800">Fees and payments are not changed</p>{!transferPreview.can_move && <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{transferPreview.problems.map((problem, index) => <p key={`${problem}-${index}`}>{problem}</p>)}</div>}</div>}
        </div>
      </Modal>
    </section>
  );
}