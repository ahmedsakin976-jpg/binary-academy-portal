import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { AlertCircle, ChevronLeft, Plus, X, UserRound, CalendarDays, CalendarCheck2, Edit2, Power, Users } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import { BatchClassDetail } from "@/components/batches/BatchClassDetail";
import { formatBatchDate, useBatchClassSummary } from "@/hooks/useBatchClassSummary";

type Branch = "muktarpara" | "satpai" | "online";
type Course = { id: string; name: string; fee: number };
type Batch = { id: string; course_id: string; name: string; branch: Branch | null; class_time: string | null; is_active: boolean; courseName: string; activeCount: number };
type EnrolledStudent = { id: string; full_name: string; phone: string; branch: Branch | null; status: string; enrollmentStatus: string };
type BatchForm = { name: string; course_id: string; branch: Branch; class_time: string };

const blankForm: BatchForm = { name: "", course_id: "", branch: "muktarpara", class_time: "" };
const branches: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const MAX_CAPACITY = 30; // Placeholder for the progress bar visual

export default function AdminBatches() {
  const { user, profile, loading: authLoading } = useAuth();
  const classSummary = useBatchClassSummary();
  const [classDetailBatch, setClassDetailBatch] = useState<Batch | null>(null);
  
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

  const toggleActive = async (batch: Batch, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening details modal
    setUpdatingId(batch.id);
    const { error: updateError } = await supabase.from("batches").update({ is_active: !batch.is_active }).eq("id", batch.id);
    if (updateError) setError("Could not update batch status.");
    else await loadData();
    setUpdatingId("");
  };

  if (authLoading) return <div className="mx-auto max-w-7xl space-y-6 px-4 py-8"><Skeleton className="h-16 w-64 rounded-2xl"/><div className="grid grid-cols-1 md:grid-cols-3 gap-6"><Skeleton className="h-64 rounded-[2rem]"/><Skeleton className="h-64 rounded-[2rem]"/><Skeleton className="h-64 rounded-[2rem]"/></div></div>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50/50">
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Batches</h1>
          <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">Class Management</p>
          {classSummary.error && <p className="mt-2 flex items-center gap-2 text-xs text-[var(--status-danger-text)]">Could not load class count - <button className="font-semibold underline" onClick={() => void classSummary.retry()}>Retry</button></p>}
        </div>
        <Button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md font-bold px-6">
          <Plus size={18} strokeWidth={2.5} className="mr-2"/> Add Batch
        </Button>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700 shadow-sm">
          <span className="flex items-center gap-2"><AlertCircle size={20} />{error}</span>
          <Button variant="ghost" className="hover:bg-red-100 text-red-800" onClick={() => void loadData()}>Retry</Button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3,4,5,6].map(item => <Skeleton key={item} className="h-[280px] rounded-[2rem]"/>)}
        </div>
      ) : batches.length === 0 ? (
        <div className="py-20 bg-white rounded-[3rem] border border-slate-100 shadow-sm flex flex-col items-center justify-center">
          <EmptyState title="No batches yet" help="Create your first batch to start enrolling students." action={<Button onClick={openAdd}><Plus size={20}/> Add batch</Button>}/>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {batches.map((batch, index) => {
            const capacityPct = Math.min(100, (batch.activeCount / MAX_CAPACITY) * 100);
            const classCount = classSummary.byBatchId[batch.id]?.total_classes;
            
            return (
              <article
                key={batch.id}
                className="group relative flex flex-col justify-between rounded-[2rem] border border-teal-100 bg-gradient-to-br from-white via-teal-50/70 to-cyan-50/70 p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-teal-300 hover:shadow-xl cursor-pointer animate-in fade-in slide-in-from-bottom-4"
                style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'both' }}
                onClick={() => void openDetail(batch)}
              >
                
                {/* Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-black text-slate-900 group-hover:text-blue-600 transition-colors">
                      {batch.name}
                    </h2>
                    <p className="mt-1 truncate text-xs font-bold text-slate-500 uppercase tracking-wider">
                      {batch.courseName} · {batch.branch ? branches[batch.branch] : "—"}
                    </p>
                  </div>
                  
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${batch.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {batch.is_active ? "Active" : "Inactive"}
                    </span>
                    <button 
                      onClick={(e) => void toggleActive(batch, e)}
                      disabled={updatingId === batch.id}
                      title={batch.is_active ? "Deactivate Batch" : "Activate Batch"}
                      className={`p-1.5 rounded-full border transition-colors ${batch.is_active ? 'border-emerald-200 text-emerald-600 hover:bg-emerald-50' : 'border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600'} disabled:opacity-50`}
                    >
                      <Power size={14} strokeWidth={2.5}/>
                    </button>
                  </div>
                </div>

                {/* Details List */}
                <div className="mt-6 space-y-3">
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
                    <UserRound size={16} className="text-slate-400" />
                    <span>No instructor assigned</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
                    <CalendarDays size={16} className="text-slate-400" />
                    <span className="truncate">{batch.class_time || "No schedule set"}</span>
                  </div>
                </div>

                <div className="mt-4">
                  {classSummary.loading ? <Skeleton className="h-9 w-32 rounded-full"/> : classSummary.error ? <button type="button" onClick={event => { event.stopPropagation(); void classSummary.retry(); }} className="min-h-10 text-xs font-medium text-[var(--status-danger-text)] underline">Could not load class count - Retry</button> : <button type="button" title={`Total classes from ${classSummary.byBatchId[batch.id]?.first_class ? formatBatchDate(classSummary.byBatchId[batch.id].first_class) : "no recorded first class"} till today`} onClick={event => { event.stopPropagation(); setClassDetailBatch(batch); }} className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${classCount === 0 ? "border-amber-200 bg-amber-50 text-amber-900" : "border-teal-200 bg-teal-50 text-teal-800"}`}><CalendarCheck2 size={15}/>{classCount ?? "—"} classes{classCount === 0 && <span className="ml-1">· No class yet</span>}</button>}
                </div>

                {/* Progress Bar (Students) */}
                <div className="mt-6">
                  <div className="flex items-end justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Users size={14} className="text-blue-500" />
                      <span className="text-xs font-bold text-slate-700">{batch.activeCount} / {MAX_CAPACITY} students</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-1000 ease-out ${capacityPct >= 100 ? 'bg-red-500' : 'bg-blue-600'}`} 
                      style={{ width: `${capacityPct}%` }} 
                    />
                  </div>
                </div>

                {/* Full Width Edit Button */}
                <button 
                  onClick={(e) => { e.stopPropagation(); openEdit(batch); }}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-50 py-3 text-sm font-bold text-slate-700 border border-slate-200 hover:bg-slate-100 hover:text-blue-600 transition-colors"
                >
                  <Edit2 size={16} /> Edit / Assign Instructor
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Slide-over Forms & Modals (Preserved Logic, Upgraded Style) */}
      
      {/* 1. Add/Edit Form */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200">
          <section className="w-full sm:max-w-lg bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <header className="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-xl font-black text-slate-900">{editing ? "Edit Batch" : "Create Batch"}</h2>
              <button onClick={() => !saving && setFormOpen(false)} className="p-2 rounded-full hover:bg-slate-200 text-slate-500 transition-colors">
                <X size={20} strokeWidth={2.5}/>
              </button>
            </header>
            
            <form onSubmit={saveBatch} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                <Input label="Batch Name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. HSC 2026 Morning" className="rounded-xl" />
                <Select label="Course" required value={form.course_id} onChange={e => setForm({ ...form, course_id: e.target.value })} className="rounded-xl">
                  <option value="">Select a course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
                {courses.length === 0 && <p className="text-xs font-bold text-amber-600">No courses available. Create a course first.</p>}
                
                <Select label="Branch" required value={form.branch} onChange={e => setForm({ ...form, branch: e.target.value as Branch })} className="rounded-xl">
                  <option value="muktarpara">Muktarpara</option>
                  <option value="satpai">Satpai</option>
                  <option value="online">Online</option>
                </Select>
                <Input label="Schedule" required value={form.class_time} onChange={e => setForm({ ...form, class_time: e.target.value })} placeholder="e.g. Sun, Tue, Thu: 6 PM" className="rounded-xl" />
                
                {formError && <p className="p-3 bg-red-50 text-red-600 rounded-xl text-sm font-bold border border-red-100">{formError}</p>}
              </div>
              
              <footer className="p-6 border-t border-slate-100 bg-white flex gap-3">
                <Button type="button" variant="secondary" onClick={() => setFormOpen(false)} className="flex-1 rounded-xl py-3 font-bold">Cancel</Button>
                <Button type="submit" disabled={saving || courses.length === 0} loading={saving} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white rounded-xl py-3 font-bold shadow-md">
                  {saving ? "Saving..." : "Save Batch"}
                </Button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {/* 2. Detail View Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200">
          <section className="w-full sm:max-w-2xl bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl overflow-hidden flex flex-col h-[90vh] sm:h-[80vh]">
            <header className="flex items-center gap-4 px-6 py-5 border-b border-slate-100 bg-slate-50/50">
              <button onClick={() => setDetail(null)} className="p-2 rounded-full hover:bg-slate-200 text-slate-500 transition-colors shrink-0">
                <ChevronLeft size={24} strokeWidth={2.5}/>
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-black uppercase tracking-widest text-blue-600">Batch Details</p>
                <h2 className="text-xl font-black text-slate-900 truncate">{detail.name}</h2>
              </div>
            </header>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* Batch Info Card */}
              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
                <div className="flex flex-wrap items-center gap-3 mb-3">
                  <span className="font-black text-slate-800 text-lg">{detail.courseName}</span>
                  <ActiveBadge active={detail.is_active} />
                  <span className="px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-widest">
                    {detail.branch ? branches[detail.branch] : "—"}
                  </span>
                </div>
                <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
                  <CalendarDays size={16}/> {detail.class_time || "No class time set"}
                </p>
              </div>

              {/* Roster */}
              <div>
                <div className="flex items-center justify-between mb-4 px-2">
                  <h3 className="text-lg font-black text-slate-900">Enrolled Roster</h3>
                  <span className="px-3 py-1 bg-slate-100 rounded-full text-xs font-bold text-slate-600">{detailStudents.length} Students</span>
                </div>
                
                {detailError && <p className="p-4 bg-red-50 text-red-700 rounded-xl text-sm font-bold border border-red-100">{detailError}</p>}
                
                {detailLoading ? (
                  <div className="space-y-3"><Skeleton className="h-20 rounded-xl"/><Skeleton className="h-20 rounded-xl"/></div>
                ) : detailStudents.length === 0 ? (
                  <div className="py-12 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                    <p className="text-sm font-bold text-slate-500">No students enrolled yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {detailStudents.map(student => (
                      <div key={student.id} className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl shadow-sm hover:border-blue-200 transition-colors">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{student.full_name}</p>
                          <p className="text-xs font-medium text-slate-500 mt-1">{student.phone} • {student.branch ? branches[student.branch] : "—"}</p>
                        </div>
                        <Badge tone={student.enrollmentStatus === "active" ? "success" : "neutral"}>
                          {student.enrollmentStatus}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            
            <footer className="p-4 border-t border-slate-100 bg-white">
              <Button variant="secondary" onClick={() => setDetail(null)} className="w-full rounded-xl py-3 font-bold bg-slate-100 hover:bg-slate-200">Close Roster</Button>
            </footer>
          </section>
        </div>
      )}
      {classDetailBatch && <BatchClassDetail open={!!classDetailBatch} onOpenChange={open => { if (!open) setClassDetailBatch(null); }} batchId={classDetailBatch.id} batchName={classDetailBatch.name} summary={classSummary.byBatchId[classDetailBatch.id]}/>}
    </main>
  );
}

function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
      {active ? "Active" : "Inactive"}
    </span>
  ); 
}