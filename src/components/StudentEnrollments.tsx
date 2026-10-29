import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, LoaderCircle, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type EnrollmentStatus = "active" | "completed" | "dropped";
type Course = { id: string; name: string; fee: number };
type Batch = { id: string; name: string; branch: Branch | null; course_id: string; is_active: boolean };
type Enrollment = { id: string; batch_id: string; course_id: string; total_fee: number; discount: number; status: EnrollmentStatus; enrolled_on: string | null };
const branchLabels: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const statusLabels: Record<EnrollmentStatus, string> = { active: "Active", completed: "Completed", dropped: "Dropped" };

export default function StudentEnrollments({ studentId, studentBranch }: { studentId: string; studentBranch: Branch | null }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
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

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [courseResult, batchResult, enrollmentResult] = await Promise.all([
      supabase.from("courses").select("id, name, fee").order("name"),
      supabase.from("batches").select("id, name, branch, course_id, is_active"),
      supabase.from("enrollments").select("id, batch_id, course_id, total_fee, discount, status, enrolled_on").eq("student_id", studentId).order("enrolled_on", { ascending: false }),
    ]);
    if (courseResult.error || batchResult.error || enrollmentResult.error) setError("Could not load enrollments. Please try again.");
    else { setCourses((courseResult.data ?? []) as Course[]); setBatches((batchResult.data ?? []) as Batch[]); setEnrollments((enrollmentResult.data ?? []) as Enrollment[]); }
    setLoading(false);
  }, [studentId]);
  useEffect(() => { void load(); }, [load]);

  const activeBatches = useMemo(() => batches.filter(batch => batch.is_active), [batches]);
  const selectedBatch = activeBatches.find(batch => batch.id === batchId);
  const payable = Math.max(0, (Number(totalFee) || 0) - (Number(discount) || 0));
  const getBatch = (id: string) => batches.find(batch => batch.id === id);
  const getCourse = (id: string) => courses.find(course => course.id === id);

  const updateStatus = async (enrollment: Enrollment, status: EnrollmentStatus) => {
    setUpdatingId(enrollment.id); setError("");
    if (status === "active" && enrollment.status !== "active") {
      const { data: duplicate, error: duplicateError } = await supabase.from("enrollments").select("id").eq("student_id", studentId).eq("batch_id", enrollment.batch_id).eq("status", "active").neq("id", enrollment.id).limit(1).maybeSingle();
      if (duplicateError || duplicate) {
        setError(duplicateError ? "Could not verify existing enrollments." : "An active enrollment already exists for this student and batch.");
        setUpdatingId("");
        return;
      }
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
    const { data, error: insertError } = await supabase.from("enrollments").insert({ student_id: studentId, batch_id: selectedBatch.id, course_id: selectedBatch.course_id, total_fee: amount, discount: discountAmount, status: "active", enrolled_on: new Date().toISOString().slice(0, 10) }).select("id, batch_id, course_id, total_fee, discount, status, enrolled_on").single();
    if (insertError) { setFormError("Could not save this enrollment. Please try again."); setSaving(false); return; }
    setEnrollments(rows => [data as Enrollment, ...rows]); setFormOpen(false); setBatchId(""); setTotalFee(""); setDiscount("0"); setSaving(false);
  };

  return <section className="border-t border-slate-200 pt-5">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold">Enrollments</h3><p className="text-xs text-slate-500">Manage this student’s course batches.</p></div><button type="button" onClick={() => { setFormOpen(!formOpen); setFormError(""); setWarning(""); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-200 px-3 text-sm font-bold text-blue-700 hover:bg-blue-50"><Plus size={16}/>{formOpen ? "Cancel" : "Enroll in Batch"}</button></div>
    {error && <div role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0"/><span>{error}</span><button type="button" onClick={() => void load()} className="ml-auto min-h-11 underline">Retry</button></div>}
    {formOpen && <div className="mb-4 space-y-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-3 sm:p-4"><div><label className="mb-1.5 block text-sm font-semibold">Active batch</label><select value={batchId} onChange={e => { const id = e.target.value; setBatchId(id); const batch = activeBatches.find(row => row.id === id); const course = batch && courses.find(row => row.id === batch.course_id); setTotalFee(course ? String(course.fee) : ""); setWarning(batch && studentBranch && batch.branch && studentBranch !== batch.branch ? `Student’s branch (${branchLabels[studentBranch]}) differs from batch branch (${branchLabels[batch.branch]})` : ""); setFormError(""); }} className="form-input"><option value="">Choose a batch</option>{activeBatches.map(batch => <option key={batch.id} value={batch.id}>{batch.name} · {batch.branch ? branchLabels[batch.branch] : "Branch not set"}</option>)}</select></div>{warning && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{warning}</p>}<div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1.5 block text-sm font-semibold">Total fee</label><input type="number" inputMode="decimal" min="0.01" step="0.01" value={totalFee} onChange={e => setTotalFee(e.target.value)} className="form-input" placeholder="0.00"/></div><div><label className="mb-1.5 block text-sm font-semibold">Discount</label><input type="number" inputMode="decimal" min="0" step="0.01" value={discount} onChange={e => setDiscount(e.target.value)} className="form-input"/></div></div><div className="rounded-xl border border-blue-100 bg-white px-3 py-2.5"><p className="text-xs font-medium text-slate-500">Payable amount</p><p className="text-lg font-bold text-blue-700">৳{payable.toLocaleString()}</p></div>{formError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{formError}</p>}<button type="button" onClick={() => void saveEnrollment()} disabled={saving || !activeBatches.length} className="min-h-11 w-full rounded-xl bg-blue-600 px-4 text-base font-bold text-white disabled:opacity-60">{saving ? "Saving enrollment…" : "Save enrollment"}</button>{!activeBatches.length && <p className="text-xs text-slate-500">There are no active batches available.</p>}</div>}
    {loading ? <div className="flex min-h-24 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin"/>Loading enrollments…</div> : enrollments.length === 0 ? <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">No enrollments yet.</div> : <div className="space-y-2">{enrollments.map(enrollment => { const batch = getBatch(enrollment.batch_id); const course = getCourse(enrollment.course_id); const payableAmount = Number(enrollment.total_fee) - Number(enrollment.discount); return <article key={enrollment.id} className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4"><div className="flex min-w-0 items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold">{batch?.name ?? "Batch unavailable"}</p><p className="mt-1 text-sm text-slate-500">{course?.name ?? "Course unavailable"}{batch?.branch ? ` · ${branchLabels[batch.branch]}` : ""}</p></div><select aria-label="Enrollment status" disabled={updatingId === enrollment.id} value={enrollment.status} onChange={e => void updateStatus(enrollment, e.target.value as EnrollmentStatus)} className="min-h-11 max-w-32 rounded-xl border border-slate-200 bg-white px-2 text-sm font-semibold disabled:opacity-60">{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-sm"><div><p className="text-xs text-slate-500">Total fee</p><p className="font-semibold">৳{Number(enrollment.total_fee).toLocaleString()}</p></div><div><p className="text-xs text-slate-500">Discount</p><p className="font-semibold">৳{Number(enrollment.discount).toLocaleString()}</p></div><div><p className="text-xs text-slate-500">Payable</p><p className="font-bold text-blue-700">৳{payableAmount.toLocaleString()}</p></div><div><p className="text-xs text-slate-500">Enrolled date</p><p className="break-words font-medium">{enrollment.enrolled_on || "—"}</p></div></div></article>; })}</div>}
  </section>;
}
