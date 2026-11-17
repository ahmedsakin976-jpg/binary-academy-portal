import { useEffect, useState } from "react";
import { AlertTriangle, Download, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Checkbox, Input, Modal, Textarea } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Preview = {
  student_code: string;
  name: string;
  phone: string;
  status: string;
  has_login: boolean;
  counts: { enrollments: number; payments_approved: number; payments_pending: number; payments_rejected: number; attendance: number; exam_results: number; quiz_attempts: number; notes: number; guardian_links: number };
  approved_amount: number;
  pending_amount: number;
  has_payments: boolean;
  needs_dropped_first: boolean;
};
type PaymentRow = { amount: number; method: string; status: string; trx_id: string | null; submitted_at: string; note: string | null };
type DeleteResult = { deleted: boolean; student_code: string; login_deleted: boolean; guardian_logins_left_without_students: number; counts: Record<string, number>; approved_amount: number };

function csvCell(value: unknown) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function DeleteStudentDialog({ studentId, open, onOpenChange, onDeleted }: { studentId: string; open: boolean; onOpenChange: (open: boolean) => void; onDeleted: () => void }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentsConfirmed, setPaymentsConfirmed] = useState(false);
  const [phoneConfirmation, setPhoneConfirmation] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [dropping, setDropping] = useState(false);
  const canDelete = !!preview && !loading && !saving && !dropping && phoneConfirmation === preview.phone && (!preview.has_payments || paymentsConfirmed) && !preview.needs_dropped_first;

  const loadPreview = async () => {
    setLoading(true);
    setError("");
    const { data, error: previewError } = await supabase.rpc("admin_student_delete_preview", { p_student_id: studentId });
    if (previewError) {
      setPreview(null);
      setError(previewError.message);
    } else {
      setPreview(data as Preview);
      setPaymentsConfirmed(false);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!open) return;
    setPhoneConfirmation("");
    setReason("");
    setPaymentsConfirmed(false);
    void loadPreview();
  }, [open, studentId]);

  const downloadPayments = async () => {
    setError("");
    const { data: enrollmentRows, error: enrollmentError } = await supabase.from("enrollments").select("id").eq("student_id", studentId);
    if (enrollmentError) { setError(enrollmentError.message); return; }
    const enrollmentIds = (enrollmentRows ?? []).map(row => row.id);
    const { data: paymentRows, error: paymentsError } = enrollmentIds.length
      ? await supabase.from("payments").select("amount, method, status, trx_id, submitted_at, note").in("enrollment_id", enrollmentIds).order("submitted_at", { ascending: true })
      : { data: [], error: null };
    if (paymentsError) { setError(paymentsError.message); return; }
    const rows = (paymentRows ?? []) as PaymentRow[];
    const csv = [["date", "amount", "method", "status", "TrxID", "note"], ...rows.map(row => [row.submitted_at, row.amount, row.method, row.status, row.trx_id, row.note])].map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `payments-${(preview?.student_code || "student").replace(/[^a-zA-Z0-9_-]/g, "_")}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const markDropped = async () => {
    setDropping(true);
    setError("");
    const { error: updateError } = await supabase.from("students").update({ status: "dropped" }).eq("id", studentId);
    if (updateError) setError(updateError.message);
    else await loadPreview();
    setDropping(false);
  };

  const deletePermanently = async () => {
    if (!preview || !canDelete) return;
    setSaving(true);
    setError("");
    const { data, error: deleteError } = await supabase.rpc("admin_delete_student_permanently", {
      p_student_id: studentId,
      p_confirm_phone: phoneConfirmation,
      p_include_payments: preview.has_payments ? paymentsConfirmed : false,
      p_reason: reason.trim() || null,
    });
    if (deleteError) {
      setError(deleteError.message);
      setSaving(false);
      return;
    }
    const result = data as DeleteResult;
    const notices = [
      result.login_deleted ? "Login removed." : "",
      result.guardian_logins_left_without_students > 0 ? `${result.guardian_logins_left_without_students} guardian login(s) now have no student. Remove them in Supabase if they are not needed.` : "",
    ].filter(Boolean);
    toast.success("Student deleted", { description: notices.join(" ") || undefined });
    onOpenChange(false);
    setSaving(false);
    onDeleted();
  };

  const paymentsCount = preview ? preview.counts.payments_approved + preview.counts.payments_pending : 0;
  const rows = preview ? [
    ["Student", `${preview.name} · ${preview.student_code}`],
    ["Enrollments", preview.counts.enrollments],
    ["Payments · approved", `${preview.counts.payments_approved} · ৳ ${Number(preview.approved_amount).toLocaleString("en-US")}`],
    ["Payments · pending", `${preview.counts.payments_pending} · ৳ ${Number(preview.pending_amount).toLocaleString("en-US")}`],
    ["Payments · rejected", preview.counts.payments_rejected],
    ["Attendance records", preview.counts.attendance],
    ["Exam results", preview.counts.exam_results],
    ["Quiz attempts", preview.counts.quiz_attempts],
    ["Notes", preview.counts.notes],
    ["Guardian links", preview.counts.guardian_links],
    ...(preview.has_login ? [["Login", "Will be removed"]] : []),
  ] as [string, string | number][] : [];

  return <Modal open={open} onOpenChange={value => { if (!saving && !dropping) onOpenChange(value); }} fullScreen title="Delete student permanently" description="Review everything that will be removed before continuing." footer={<><Button variant="secondary" disabled={saving || dropping} onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="danger" loading={saving} disabled={!canDelete} onClick={() => void deletePermanently()}><Trash2 size={16}/>Delete permanently</Button></>}>
    {loading ? <div className="grid min-h-48 place-items-center"><LoaderCircle className="animate-spin text-[var(--accent-600)]"/></div> : error && !preview ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}<Button variant="secondary" className="mt-3 w-full" onClick={() => void loadPreview()}>Retry</Button></div> : preview && <div className="space-y-5">
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4"><h3 className="text-sm font-semibold text-[var(--text-primary)]">What will be deleted</h3><dl className="mt-3 divide-y divide-[var(--border)]">{rows.map(([label, value]) => <div key={label} className="flex items-start justify-between gap-4 py-2 text-sm"><dt className="text-[var(--text-secondary)]">{label}</dt><dd className="text-right font-semibold text-[var(--text-primary)]">{value}</dd></div>)}</dl><p className="mt-3 text-sm font-bold text-red-700 dark:text-red-300">This cannot be undone.</p></section>
      {preview.has_payments && <section className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"><div className="flex gap-2 text-sm font-medium"><AlertTriangle size={18} className="mt-0.5 shrink-0"/><p>This student has payment records. Deleting them changes your collected totals and receipts for past months. If the student only left the course, mark them as Dropped instead.</p></div><div className="flex flex-col gap-2 sm:flex-row"><Button variant="secondary" onClick={() => void downloadPayments()}><Download size={16}/>Download payment history (CSV)</Button>{preview.status !== "dropped" && <Button variant="secondary" loading={dropping} disabled={dropping || saving} onClick={() => void markDropped()}>Mark as Dropped</Button>}</div><Checkbox id="include-student-payments" checked={paymentsConfirmed} onChange={event => setPaymentsConfirmed(event.target.checked)} label={`I understand that ${paymentsCount} payment records worth ৳ ${Number(preview.approved_amount).toLocaleString("en-US")} will be deleted too.`}/></section>}
      {preview.needs_dropped_first && <div className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"><p>Mark this student as Dropped first.</p>{!preview.has_payments && preview.status !== "dropped" && <Button variant="secondary" loading={dropping} disabled={dropping || saving} onClick={() => void markDropped()}>Mark as Dropped</Button>}</div>}
      <Textarea label="Reason (optional)" maxLength={300} value={reason} onChange={event => setReason(event.target.value)} placeholder="Add a reason for the audit record" helper={`${reason.length}/300 characters`}/>
      <Input label="Type the student's phone number to confirm" value={phoneConfirmation} onChange={event => setPhoneConfirmation(event.target.value)} autoComplete="off" placeholder={preview.phone}/>
    </div>}
  </Modal>;
}

export default DeleteStudentDialog;
