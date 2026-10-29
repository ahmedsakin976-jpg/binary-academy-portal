import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { AlertCircle, CalendarDays, ChevronLeft, LoaderCircle, Plus, Users, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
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

  if (authLoading) return <main className="grid min-h-screen place-items-center"><LoaderCircle className="animate-spin text-blue-600"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  return <main className="min-h-screen overflow-x-clip bg-[#f5f7fb] pb-[calc(6rem+env(safe-area-inset-bottom))] text-slate-900 lg:pl-64 lg:pb-8"><AdminNavigation/><div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8 lg:px-10">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Admin</p><h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-bold sm:text-3xl">Batches <span className="text-sm font-medium text-slate-400">ব্যাচসমূহ</span></h1></div><button onClick={openAdd} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 sm:w-auto"><Plus size={17}/>Add Batch</button></header>
    <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5 md:p-6"><div className="mb-4"><h2 className="text-lg font-bold">All batches</h2><p className="mt-1 text-sm text-slate-500">Manage batches and enrolled students.</p></div>
      {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><span className="flex items-center gap-2"><AlertCircle size={17}/>{error}</span><button className="min-h-11 px-2 font-bold underline" onClick={() => void loadData()}>Retry</button></div>}
      {loading ? <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin"/>Loading batches…</div> : batches.length === 0 ? <div className="flex min-h-56 flex-col items-center justify-center text-center"><CalendarDays className="text-blue-500" size={30}/><p className="mt-3 font-bold">No batches yet</p><p className="mt-1 text-sm text-slate-500">Add a batch to get started.</p></div> : <>
        <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[760px] text-left"><thead><tr className="border-y border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400"><th className="px-3 py-3">Batch</th><th className="px-3 py-3">Course</th><th className="px-3 py-3">Branch</th><th className="px-3 py-3">Class time</th><th className="px-3 py-3">Active students</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Action</th></tr></thead><tbody className="divide-y divide-slate-100">{batches.map(batch => <tr key={batch.id} className="hover:bg-slate-50"><td className="px-3 py-4"><button className="text-left font-semibold text-blue-700 hover:underline" onClick={() => void openDetail(batch)}>{batch.name}</button></td><td className="px-3 py-4 text-sm">{batch.courseName}</td><td className="px-3 py-4 text-sm">{batch.branch ? branches[batch.branch] : "—"}</td><td className="px-3 py-4 text-sm">{batch.class_time || "—"}</td><td className="px-3 py-4 text-sm">{batch.activeCount}</td><td className="px-3 py-4"><ActiveBadge active={batch.is_active}/></td><td className="px-3 py-3"><div className="flex gap-2"><button onClick={() => openEdit(batch)} className="min-h-11 rounded-lg border px-3 text-sm font-semibold">Edit</button><button disabled={updatingId === batch.id} onClick={() => void toggleActive(batch)} className="min-h-11 rounded-lg border px-3 text-sm font-semibold disabled:opacity-50">{updatingId === batch.id ? "…" : batch.is_active ? "Deactivate" : "Activate"}</button></div></td></tr>)}</tbody></table></div>
        <div className="space-y-3 md:hidden">{batches.map(batch => <article key={batch.id} className="rounded-xl border border-slate-200 p-4"><button onClick={() => void openDetail(batch)} className="min-h-11 max-w-full break-words text-left text-base font-bold text-blue-700">{batch.name}</button><div className="mt-2 flex flex-wrap items-center gap-2"><ActiveBadge active={batch.is_active}/><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{batch.branch ? branches[batch.branch] : "—"}</span></div><div className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-2 border-t border-slate-100 pt-3 text-sm"><span className="text-slate-500">Course</span><span className="break-words text-right">{batch.courseName}</span><span className="text-slate-500">Class time</span><span className="break-words text-right">{batch.class_time || "—"}</span><span className="text-slate-500">Active students</span><span className="text-right">{batch.activeCount}</span></div><div className="mt-4 flex gap-2"><button onClick={() => openEdit(batch)} className="min-h-11 flex-1 rounded-xl border text-sm font-semibold">Edit</button><button disabled={updatingId === batch.id} onClick={() => void toggleActive(batch)} className="min-h-11 flex-1 rounded-xl border text-sm font-semibold disabled:opacity-50">{updatingId === batch.id ? "Updating…" : batch.is_active ? "Deactivate" : "Activate"}</button></div></article>)}</div>
      </>}
    </section>
  </div>

  {formOpen && <div className="fixed inset-0 z-40 flex items-stretch justify-center bg-white sm:items-center sm:bg-slate-950/40 sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="batch-form-title" className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[92dvh] sm:max-w-lg sm:rounded-3xl"><header className="flex items-center justify-between border-b px-4 py-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6"><h2 id="batch-form-title" className="text-xl font-bold">{editing ? "Edit batch" : "Add batch"}</h2><button onClick={() => !saving && setFormOpen(false)} aria-label="Close" className="grid min-h-11 min-w-11 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"><X size={19}/></button></header><form onSubmit={saveBatch} className="flex min-h-0 flex-1 flex-col"><div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6"><div><Label>Name</Label><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="form-input" placeholder="e.g. Batch A"/></div><div><Label>Course</Label><select required value={form.course_id} onChange={e => setForm({ ...form, course_id: e.target.value })} className="form-input"><option value="">Select a course</option>{courses.map(course => <option key={course.id} value={course.id}>{course.name}</option>)}</select>{courses.length === 0 && <p className="mt-1 text-sm text-amber-700">No courses are available.</p>}</div><div><Label>Branch</Label><select required value={form.branch} onChange={e => setForm({ ...form, branch: e.target.value as Branch })} className="form-input"><option value="muktarpara">Muktarpara</option><option value="satpai">Satpai</option><option value="online">Online</option></select></div><div><Label>Class time</Label><input required value={form.class_time} onChange={e => setForm({ ...form, class_time: e.target.value })} className="form-input" placeholder="Sat-Mon-Wed, 5:00 PM"/></div>{formError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{formError}</p>}</div><footer className="flex gap-3 border-t bg-white px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-6"><button type="button" onClick={() => setFormOpen(false)} className="min-h-11 flex-1 rounded-xl border text-base font-semibold">Cancel</button><button disabled={saving || courses.length === 0} className="min-h-11 flex-1 rounded-xl bg-blue-600 text-base font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save batch"}</button></footer></form></section></div>}

  {detail && <div className="fixed inset-0 z-40 flex items-stretch justify-center bg-white sm:items-center sm:bg-slate-950/40 sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="batch-detail-title" className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#f5f7fb] sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-3xl"><header className="flex items-center gap-3 border-b bg-white px-4 py-3 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-6"><button onClick={() => setDetail(null)} className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-slate-100"><ChevronLeft size={20}/></button><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Batch details</p><h2 id="batch-detail-title" className="break-words text-lg font-bold">{detail.name}</h2></div><button onClick={() => setDetail(null)} aria-label="Close" className="grid min-h-11 min-w-11 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"><X size={18}/></button></header><div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6"><div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{detail.courseName}</span><ActiveBadge active={detail.is_active}/></div><p className="mt-2 text-sm text-slate-600">{detail.branch ? branches[detail.branch] : "—"} · {detail.class_time || "No class time"}</p></div><div className="mb-3 mt-6 flex items-center justify-between"><h3 className="font-bold">Enrolled students</h3><span className="text-sm text-slate-500">{detailStudents.length}</span></div>{detailError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{detailError}</p>}{detailLoading ? <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin"/>Loading students…</div> : detailStudents.length === 0 ? <div className="rounded-2xl border border-dashed bg-white p-8 text-center"><Users className="mx-auto text-slate-400"/><p className="mt-2 text-sm text-slate-500">No students enrolled in this batch yet.</p></div> : <div className="space-y-2">{detailStudents.map(student => <article key={student.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex min-w-0 items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold">{student.full_name}</p><p className="mt-1 break-all text-sm text-slate-500">{student.phone}</p></div><span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize">{student.enrollmentStatus}</span></div><p className="mt-2 text-xs text-slate-500">Student branch: {student.branch ? branches[student.branch] : "—"}</p></article>)}</div>}</div><footer className="border-t bg-white p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:rounded-b-3xl"><button onClick={() => setDetail(null)} className="min-h-11 w-full rounded-xl border text-sm font-semibold">Close</button></footer></section></div>}
  </main>;
}

function Label({ children }: { children: string }) { return <label className="mb-1.5 block text-sm font-semibold text-slate-700">{children}</label>; }
function ActiveBadge({ active }: { active: boolean }) { return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{active ? "Active" : "Inactive"}</span>; }
