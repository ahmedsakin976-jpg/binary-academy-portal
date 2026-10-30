import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { AlertCircle, ChevronLeft, Plus, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import { Badge, Button, Card, EmptyState, Input, PageHeader, ResponsiveList, Select, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type Course = { id: string; name: string; fee: number };
type Batch = { id: string; course_id: string; name: string; branch: Branch | null; class_time: string | null; is_active: boolean; courseName: string; activeCount: number };
type EnrolledStudent = { id: string; full_name: string; phone: string; branch: Branch | null; status: string; enrollmentStatus: string };
type BatchForm = { name: string; course_id: string; branch: Branch; class_time: string };
const blankForm: BatchForm = { name: "", course_id: "", branch: "muktarpara", class_time: "" };
const branches: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };

export default function AdminBatches() {
  const { user, profile, loading: authLoading } = useAuth();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Batch | null>(null);
  const [form, setForm] = useState<BatchForm>(blankForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<Batch | null>(null);
  const [detailStudents, setDetailStudents] = useState<EnrolledStudent[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true); setError("");
    const [coursesResult, batchesResult, enrollmentResult] = await Promise.all([
      supabase.from("courses").select("id, name, fee").order("name"),
      supabase.from("batches").select("id, course_id, name, branch, class_time, is_active").order("name"),
      supabase.from("enrollments").select("batch_id").eq("status", "active"),
    ]);
    if (coursesResult.error || batchesResult.error || enrollmentResult.error) {
      setError("Could not load batches. Please try again."); setLoading(false); return;
    }
    const courseRows = (coursesResult.data ?? []) as Course[];
    const counts = new Map<string, number>();
    for (const enrollment of enrollmentResult.data ?? []) counts.set(enrollment.batch_id, (counts.get(enrollment.batch_id) ?? 0) + 1);
    setCourses(courseRows);
    setBatches(((batchesResult.data ?? []) as Omit<Batch, "courseName" | "activeCount">[]).map(batch => ({
      ...batch,
      courseName: courseRows.find(course => course.id === batch.course_id)?.name ?? "Unknown course",
      activeCount: counts.get(batch.id) ?? 0,
    })));
    setLoading(false);
  }, []);

  useEffect(() => { if (profile?.role === "admin") void loadData(); }, [profile?.role, loadData]);

  const openAdd = () => { setEditing(null); setForm({ ...blankForm, course_id: courses[0]?.id ?? "" }); setFormError(""); setFormOpen(true); };
  const openEdit = (batch: Batch) => { setEditing(batch); setForm({ name: batch.name, course_id: batch.course_id, branch: batch.branch ?? "muktarpara", class_time: batch.class_time ?? "" }); setFormError(""); setFormOpen(true); };
  const openDetail = async (batch: Batch) => {
    setDetail(batch); setDetailStudents([]); setDetailError(""); setDetailLoading(true);
    const { data, error: queryError } = await supabase.from("enrollments").select("id, status, student_id").eq("batch_id", batch.id);
    if (queryError) { setDetailError("Could not load enrolled students."); setDetailLoading(false); return; }
    const enrollmentRows = data ?? [];
    const studentIds = enrollmentRows.map(row => row.student_id);
    if (studentIds.length) {
      const { data: studentData, error: studentError } = await supabase.from("students").select("id, full_name, phone, branch, status").in("id", studentIds).order("full_name");
      if (studentError) setDetailError("Could not load enrolled students.");
      else setDetailStudents(((studentData ?? []) as Omit<EnrolledStudent, "enrollmentStatus">[]).map(student => ({ ...student, enrollmentStatus: enrollmentRows.find(row => row.student_id === student.id)?.status ?? "active" })));
    }
    setDetailLoading(false);
  };

  const saveBatch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setFormError("");
    if (!form.name.trim() || !form.course_id || !form.branch || !form.class_time.trim()) { setFormError("Complete all required fields."); return; }
    setSaving(true);
    const values = { name: form.name.trim(), course_id: form.course_id, branch: form.branch, class_time: form.class_time.trim() };
    const result = editing ? await supabase.from("batches").update(values).eq("id", editing.id) : await supabase.from("batches").insert({ ...values, is_active: true });
    if (result.error) { setFormError("Could not save this batch. Please try again."); setSaving(false); return; }
    setFormOpen(false); setSaving(false); await loadData();
  };

  const toggleActive = async (batch: Batch) => {
    setUpdatingId(batch.id);
    const { error: updateError } = await supabase.from("batches").update({ is_active: !batch.is_active }).eq("id", batch.id);
    if (updateError) setError("Could not update batch status.");
    else await loadData();
    setUpdatingId("");
  };

  if (authLoading) return <main className="min-h-screen bg-[var(--page-background)] p-4 md:p-8"><div className="mx-auto max-w-5xl space-y-6"><Skeleton className="h-12 w-48"/><Skeleton className="h-64 w-full"/></div></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  return <main className="min-h-screen overflow-x-clip bg-[var(--page-background)] pb-[calc(80px+env(safe-area-inset-bottom))] text-[var(--text-primary)] md:pb-8"><AdminNavigation/><div className="mx-auto max-w-[1120px] space-y-6 px-4 py-5 md:px-6 md:py-8 lg:px-8"><PageHeader title="Batches" subtitle="ব্যাচসমূহ" actions={<Button onClick={openAdd}><Plus size={20} strokeWidth={1.75}/>Add Batch</Button>}/>
    <Card title="All batches" action={<span className="text-[12px] text-[var(--text-secondary)]">Manage batches and enrolled students.</span>}>{error && <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={20} strokeWidth={1.75}/>{error}</span><Button variant="ghost" onClick={() => void loadData()}>Retry</Button></div>}{loading ? <div className="grid gap-3 md:grid-cols-2">{[0,1,2,3].map(item => <Skeleton key={item} className="h-28"/>)}</div> : batches.length === 0 ? <EmptyState title="No batches yet" help="Add a batch to get started." action={<Button variant="secondary" onClick={openAdd}><Plus size={20} strokeWidth={1.75}/>Add batch</Button>}/> : <ResponsiveList rows={batches.map(batch => ({ ...batch, statusBadge: <Badge tone={batch.is_active ? "success" : "neutral"}>{batch.is_active ? "Active" : "Inactive"}</Badge> }))} rowKey={batch => batch.id} primary="name" status="statusBadge" columns={[{ key: "name", label: "Batch", render: batch => <Button variant="ghost" onClick={() => void openDetail(batch)}>{batch.name}</Button> }, { key: "courseName", label: "Course" }, { key: "branch", label: "Branch", render: batch => <Badge tone="neutral">{batch.branch ? branches[batch.branch] : "—"}</Badge> }, { key: "class_time", label: "Class time", render: batch => batch.class_time || "—" }, { key: "activeCount", label: "Active students", align: "right" }, { key: "statusBadge", label: "Status" }]} actions={batch => <div className="grid gap-1"><Button variant="ghost" onClick={() => openEdit(batch)}>Edit</Button><Button variant="ghost" disabled={updatingId === batch.id} onClick={() => void toggleActive(batch)}>{updatingId === batch.id ? "Updating…" : batch.is_active ? "Deactivate" : "Activate"}</Button></div>}/>}</Card>
  </div>

  {formOpen && <div className="fixed inset-0 z-40 flex items-stretch justify-center bg-[var(--surface)] sm:items-center sm:bg-[var(--overlay-scrim)] sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="batch-form-title" className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--surface)] sm:h-auto sm:max-h-[92dvh] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-[var(--border)]"><header className="flex items-center justify-between border-b border-[var(--border)] px-4 py-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6"><h2 id="batch-form-title" className="text-[20px] font-semibold text-[var(--text-primary)]">{editing ? "Edit batch" : "Add batch"}</h2><button onClick={() => !saving && setFormOpen(false)} aria-label="Close" className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><X size={20} strokeWidth={1.75}/></button></header><form onSubmit={saveBatch} className="flex min-h-0 flex-1 flex-col"><div className="grid flex-1 content-start gap-4 overflow-y-auto px-4 py-5 md:grid-cols-2 sm:px-6"><Input label="Name" required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className="form-input" placeholder="e.g. Batch A"/><Select label="Course" required value={form.course_id} onChange={event => setForm({ ...form, course_id: event.target.value })}><option value="">Select a course</option>{courses.map(course => <option key={course.id} value={course.id}>{course.name}</option>)}</Select>{courses.length === 0 && <p className="text-[14px] text-[var(--status-warning-text)]">No courses are available.</p>}<Select label="Branch" required value={form.branch} onChange={event => setForm({ ...form, branch: event.target.value as Branch })}><option value="muktarpara">Muktarpara</option><option value="satpai">Satpai</option><option value="online">Online</option></Select><Input label="Class time" required value={form.class_time} onChange={event => setForm({ ...form, class_time: event.target.value })} className="form-input" placeholder="Sat-Mon-Wed, 5:00 PM"/>{formError && <p role="alert" className="rounded-lg border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)] md:col-span-2">{formError}</p>}</div><footer className="sticky bottom-0 flex gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-6"><Button type="button" variant="secondary" onClick={() => setFormOpen(false)} className="flex-1">Cancel</Button><Button type="submit" disabled={saving || courses.length === 0} loading={saving} className="flex-1">{saving ? "Saving…" : "Save batch"}</Button></footer></form></section></div>}

  {detail && <div className="fixed inset-0 z-40 flex items-stretch justify-center bg-[var(--surface)] sm:items-center sm:bg-[var(--overlay-scrim)] sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="batch-detail-title" className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--page-background)] sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-[var(--border)]"><header className="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-6"><button onClick={() => setDetail(null)} className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-[var(--surface-subtle)]"><ChevronLeft size={20}/></button><div className="min-w-0 flex-1"><p className="text-[12px] font-medium text-[var(--accent-700)]">Batch details</p><h2 id="batch-detail-title" className="break-words text-[18px] font-semibold text-[var(--text-primary)]">{detail.name}</h2></div><button onClick={() => setDetail(null)} aria-label="Close" className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><X size={20}/></button></header><div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6"><Card><div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-[var(--text-primary)]">{detail.courseName}</span><ActiveBadge active={detail.is_active}/><Badge tone="neutral">{detail.branch ? branches[detail.branch] : "—"}</Badge></div><p className="mt-2 text-[14px] text-[var(--text-secondary)]">{detail.class_time || "No class time"}</p></Card><div className="flex items-center justify-between"><h3 className="text-[18px] font-semibold text-[var(--text-primary)]">Enrolled students</h3><span className="text-[14px] text-[var(--text-secondary)]">{detailStudents.length}</span></div>{detailError && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{detailError}</p>}{detailLoading ? <Skeleton className="h-32 w-full"/> : detailStudents.length === 0 ? <EmptyState title="No students enrolled in this batch yet."/> : <div className="space-y-3">{detailStudents.map(student => <Card key={student.id}><div className="flex min-w-0 items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-medium text-[var(--text-primary)]">{student.full_name}</p><p className="mt-1 break-all text-[14px] text-[var(--text-secondary)]">{student.phone}</p></div><Badge tone={student.enrollmentStatus === "active" ? "success" : "neutral"}>{student.enrollmentStatus}</Badge></div><p className="mt-2 text-[12px] text-[var(--text-secondary)]">Student branch: {student.branch ? branches[student.branch] : "—"}</p></Card>)}</div>}</div><footer className="border-t border-[var(--border)] bg-[var(--surface)] p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]"><Button variant="secondary" onClick={() => setDetail(null)} className="w-full">Close</Button></footer></section></div>}
  </main>;
}

function ActiveBadge({ active }: { active: boolean }) { return <Badge tone={active ? "success" : "neutral"}>{active ? "Active" : "Inactive"}</Badge>; }
