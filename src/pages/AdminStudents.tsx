import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, Check, ChevronDown, LoaderCircle, Plus, Search, Users, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type Status = "active" | "dropped";
type Student = { id: string; full_name: string; phone: string; guardian_phone: string | null; school: string | null; branch: Branch | null; status: Status; created_at: string | null };
type StudentForm = { full_name: string; phone: string; guardian_phone: string; school: string; branch: Branch; status: Status };
const emptyForm: StudentForm = { full_name: "", phone: "", guardian_phone: "", school: "", branch: "muktarpara", status: "active" };
const branchLabels: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const statusLabels: Record<Status, string> = { active: "Active", dropped: "Dropped" };

export default function AdminStudents() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<Student | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<StudentForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data, error } = await supabase.from("students").select("id, full_name, phone, guardian_phone, school, branch, status, created_at").order("created_at", { ascending: false });
    if (error) setLoadError("Could not load students. Please try again.");
    else setStudents((data ?? []) as Student[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (profile?.role === "admin") void loadStudents();
  }, [profile?.role, loadStudents]);

  const filteredStudents = useMemo(() => students.filter((student) => {
    const term = search.trim().toLowerCase();
    const matchesTerm = !term || student.full_name.toLowerCase().includes(term) || student.phone.includes(term) || (student.guardian_phone ?? "").includes(term);
    return matchesTerm && (branchFilter === "all" || student.branch === branchFilter) && (statusFilter === "all" || student.status === statusFilter);
  }), [students, search, branchFilter, statusFilter]);

  if (authLoading) return <main className="grid min-h-screen place-items-center bg-slate-50"><LoaderCircle className="animate-spin text-blue-600"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const openAdd = () => { setEditing(null); setForm(emptyForm); setFormError(""); setSuccess(false); setModalOpen(true); };
  const openEdit = (student: Student) => { setEditing(student); setForm({ full_name: student.full_name, phone: student.phone, guardian_phone: student.guardian_phone ?? "", school: student.school ?? "", branch: student.branch ?? "muktarpara", status: student.status }); setFormError(""); setSuccess(false); setModalOpen(true); };
  const closeModal = () => { if (!saving) setModalOpen(false); };

  const saveStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (!/^01\d{9}$/.test(form.phone.trim())) { setFormError("Phone must be 11 digits and start with 01."); return; }
    if (form.guardian_phone.trim() && !/^01\d{9}$/.test(form.guardian_phone.trim())) { setFormError("Guardian phone must be 11 digits and start with 01."); return; }
    if (!form.full_name.trim()) { setFormError("Full name is required."); return; }

    setSaving(true);
    const values = { full_name: form.full_name.trim(), phone: form.phone.trim(), guardian_phone: form.guardian_phone.trim() || null, school: form.school.trim() || null, branch: form.branch, status: form.status };
    const duplicateCheck = await supabase.from("students").select("id").eq("phone", values.phone).maybeSingle();
    if (duplicateCheck.error) {
      setFormError("Could not check this phone number. Please try again."); setSaving(false); return;
    }
    if (duplicateCheck.data && duplicateCheck.data.id !== editing?.id) {
      setFormError("A student with this phone number already exists."); setSaving(false); return;
    }

    const result = editing
      ? await supabase.from("students").update(values).eq("id", editing.id)
      : await supabase.from("students").insert(values);
    if (result.error) {
      setFormError(result.error.code === "23505" ? "A student with this phone number already exists." : "Could not save this student. Please try again.");
      setSaving(false); return;
    }
    await loadStudents();
    setSuccess(!editing);
    if (editing) setModalOpen(false);
    setSaving(false);
  };

  return <div className="min-h-screen bg-[#f5f7fb] text-slate-900 lg:pl-64">
    <AdminNavigation/>
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-5 sm:px-7 sm:pt-8 lg:px-10 lg:pb-10">
      <header className="mb-7 flex items-center justify-between lg:mb-9"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Admin / Students</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Students <span className="ml-1 text-sm font-medium text-slate-400">শিক্ষার্থী তালিকা</span></h1></div><button onClick={() => void signOut()} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">Log out</button></header>
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-bold">All students</h2><p className="mt-1 text-sm text-slate-500">Manage student records and status.</p></div><button onClick={openAdd} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white shadow-md shadow-blue-600/15 transition hover:bg-blue-700"><Plus size={17}/> Add Student</button></div>
        <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(200px,1fr)_180px_160px]"><label className="relative block"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or phone" className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"/></label><div className="relative"><select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-9 text-sm text-slate-700 outline-none focus:border-blue-500"><option value="all">All branches</option><option value="muktarpara">Muktarpara</option><option value="satpai">Satpai</option><option value="online">Online</option></select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"/></div><div className="relative"><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-9 text-sm text-slate-700 outline-none focus:border-blue-500"><option value="all">All statuses</option><option value="active">Active</option><option value="dropped">Dropped</option></select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"/></div></div>
        {loadError && <div role="alert" className="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span className="flex items-center gap-2"><AlertCircle size={17}/>{loadError}</span><button onClick={() => void loadStudents()} className="font-bold underline">Retry</button></div>}
        {loading ? <div className="flex min-h-52 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin"/>Loading students…</div> : filteredStudents.length === 0 ? <div className="flex min-h-60 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-5 text-center"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Users size={22}/></div><p className="mt-4 font-bold text-slate-800">{students.length === 0 ? "No students yet" : "No matching students"}</p><p className="mt-1 text-sm text-slate-500">{students.length === 0 ? "Add a student to get started." : "Try changing your search or filters."}</p></div> : <>
          <div className="hidden overflow-x-auto sm:block"><table className="w-full min-w-[760px] text-left"><thead><tr className="border-y border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400"><th className="px-3 py-3">Name</th><th className="px-3 py-3">Phone</th><th className="px-3 py-3">Guardian Phone</th><th className="px-3 py-3">School</th><th className="px-3 py-3">Branch</th><th className="px-3 py-3">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredStudents.map(student => <tr key={student.id} onClick={() => openEdit(student)} className="cursor-pointer transition hover:bg-slate-50"><td className="px-3 py-4 text-sm font-semibold text-slate-800">{student.full_name}</td><td className="px-3 py-4 text-sm text-slate-600">{student.phone}</td><td className="px-3 py-4 text-sm text-slate-600">{student.guardian_phone || "—"}</td><td className="px-3 py-4 text-sm text-slate-600">{student.school || "—"}</td><td className="px-3 py-4 text-sm text-slate-600">{student.branch ? branchLabels[student.branch] : "—"}</td><td className="px-3 py-4"><StatusBadge status={student.status}/></td></tr>)}</tbody></table></div>
          <div className="space-y-3 sm:hidden">{filteredStudents.map(student => <button key={student.id} onClick={() => openEdit(student)} className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm"><div className="flex items-start justify-between gap-2"><div><p className="font-bold text-slate-900">{student.full_name}</p><p className="mt-1 text-sm text-slate-500">{student.phone}</p></div><StatusBadge status={student.status}/></div><div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-100 pt-3 text-xs"><span className="text-slate-400">Guardian phone</span><span className="text-right text-slate-600">{student.guardian_phone || "—"}</span><span className="text-slate-400">School</span><span className="text-right text-slate-600">{student.school || "—"}</span><span className="text-slate-400">Branch</span><span className="text-right text-slate-600">{student.branch ? branchLabels[student.branch] : "—"}</span></div></button>)}</div>
        </>}
        {!loading && filteredStudents.length > 0 && <p className="mt-4 text-xs text-slate-400">Showing {filteredStudents.length} of {students.length} students</p>}
      </section>
    </div>

    {modalOpen && <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}><section role="dialog" aria-modal="true" aria-labelledby="student-form-title" className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-xl sm:rounded-3xl sm:p-7"><div className="mb-5 flex items-start justify-between"><div><h2 id="student-form-title" className="text-xl font-bold">{editing ? "Edit student" : "Add student"}</h2><p className="mt-1 text-sm text-slate-500">Enter the student details below.</p></div><button onClick={closeModal} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={19}/></button></div>
      <form onSubmit={saveStudent} className="space-y-4"><div><FieldLabel>Full name</FieldLabel><input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} className="form-input" placeholder="Student name"/></div><div className="grid gap-4 sm:grid-cols-2"><div><FieldLabel>Phone</FieldLabel><input required inputMode="numeric" maxLength={11} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 11) })} className="form-input" placeholder="01XXXXXXXXX"/><p className="mt-1 text-xs text-slate-400">11 digits, starting with 01</p></div><div><FieldLabel>Guardian phone</FieldLabel><input inputMode="numeric" maxLength={11} value={form.guardian_phone} onChange={e => setForm({ ...form, guardian_phone: e.target.value.replace(/\D/g, "").slice(0, 11) })} className="form-input" placeholder="01XXXXXXXXX"/></div></div><div><FieldLabel>School</FieldLabel><input value={form.school} onChange={e => setForm({ ...form, school: e.target.value })} className="form-input" placeholder="School name"/></div><div className="grid gap-4 sm:grid-cols-2"><div><FieldLabel>Branch</FieldLabel><select value={form.branch} onChange={e => setForm({ ...form, branch: e.target.value as Branch })} className="form-input"><option value="muktarpara">Muktarpara</option><option value="satpai">Satpai</option><option value="online">Online</option></select></div>{editing && <div><FieldLabel>Status</FieldLabel><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as Status })} className="form-input"><option value="active">Active</option><option value="dropped">Dropped</option></select></div>}</div>
      {formError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{formError}</div>}
      {success && <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"><Check size={17} className="mt-0.5 shrink-0"/><span>Student added. Now create this student’s login in Supabase using phone@binaryacademy.app</span></div>}
      <div className="flex gap-3 pt-2"><button type="button" onClick={closeModal} className="h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button><button disabled={saving} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60">{saving && <LoaderCircle size={16} className="animate-spin"/>}{editing ? "Save changes" : "Add student"}</button></div></form>
    </section></div>}
  </div>;
}

function FieldLabel({ children }: { children: string }) { return <label className="mb-1.5 block text-sm font-semibold text-slate-700">{children}</label>; }
function StatusBadge({ status }: { status: Status }) { return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{statusLabels[status]}</span>; }
