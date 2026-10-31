import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { AlertCircle, Check, Plus, Search, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import StudentEnrollments from "@/components/StudentEnrollments";
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, ResponsiveList, Select, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type Status = "active" | "dropped";
type Student = { id: string; full_name: string; phone: string; guardian_phone: string | null; school: string | null; branch: Branch | null; status: Status; created_at: string | null; totalDue: number };
type StudentForm = { full_name: string; phone: string; guardian_phone: string; school: string; branch: Branch; status: Status };
const emptyForm: StudentForm = { full_name: "", phone: "", guardian_phone: "", school: "", branch: "muktarpara", status: "active" };
const branchLabels: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const statusLabels: Record<Status, string> = { active: "Active", dropped: "Dropped" };

export default function AdminStudents() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<StudentForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState(false);
  const [admittingInquiryId, setAdmittingInquiryId] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const [studentResult, enrollmentResult] = await Promise.all([
      supabase.from("students").select("id, full_name, phone, guardian_phone, school, branch, status, created_at").order("created_at", { ascending: false }),
      supabase.from("enrollments").select("id, student_id").eq("status", "active"),
    ]);
    if (studentResult.error || enrollmentResult.error) {
      setLoadError("Could not load students and due balances. Please try again.");
      setLoading(false);
      return;
    }
    const activeEnrollments = enrollmentResult.data ?? [];
    let balances: { student_id: string; due: number }[] = [];
    if (activeEnrollments.length) {
      const { data: balanceData, error: balanceError } = await supabase.from("enrollment_balances").select("student_id, due").in("enrollment_id", activeEnrollments.map(row => row.id));
      if (balanceError) {
        setLoadError("Could not load student due balances. Please try again.");
        setLoading(false);
        return;
      }
      balances = (balanceData ?? []) as { student_id: string; due: number }[];
    }
    const dueByStudent = new Map<string, number>();
    for (const balance of balances) dueByStudent.set(balance.student_id, (dueByStudent.get(balance.student_id) ?? 0) + Number(balance.due));
    setStudents(((studentResult.data ?? []) as Omit<Student, "totalDue">[]).map(student => ({ ...student, totalDue: dueByStudent.get(student.id) ?? 0 })));
    setLoading(false);
  }, []);

  useEffect(() => { if (profile?.role === "admin") void loadStudents(); }, [profile?.role, loadStudents]);
  useEffect(() => {
    const studentId = searchParams.get("student");
    const student = students.find(row => row.id === studentId);
    if (!loading && student) {
      setEditing(student);
      setForm({ full_name: student.full_name, phone: student.phone, guardian_phone: student.guardian_phone ?? "", school: student.school ?? "", branch: student.branch ?? "muktarpara", status: student.status });
      setFormError("");
      setSuccess(false);
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [loading, searchParams, setSearchParams, students]);
  useEffect(() => {
    const inquiryId = searchParams.get("admitInquiry");
    if (!inquiryId || loading || profile?.role !== "admin") return;
    let active = true;
    supabase.from("inquiries").select("id, full_name, phone").eq("id", inquiryId).maybeSingle().then(({ data, error }) => {
      if (!active) return;
      if (error || !data) { setEditing(null); setForm(emptyForm); setFormError("Could not load this inquiry to start student admission."); setModalOpen(true); setSearchParams({}, { replace: true }); return; }
      setEditing(null);
      setAdmittingInquiryId(data.id);
      setForm({ ...emptyForm, full_name: data.full_name, phone: data.phone });
      setFormError("");
      setSuccess(false);
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    });
    return () => { active = false; };
  }, [loading, profile?.role, searchParams, setSearchParams]);

  const filteredStudents = useMemo(() => students.filter((student) => {
    const term = search.trim().toLowerCase();
    const matchesTerm = !term || student.full_name.toLowerCase().includes(term) || student.phone.includes(term) || (student.guardian_phone ?? "").includes(term);
    return matchesTerm && (branchFilter === "all" || student.branch === branchFilter) && (statusFilter === "all" || student.status === statusFilter);
  }), [students, search, branchFilter, statusFilter]);

  if (authLoading) return <main className="min-h-screen bg-[var(--page-background)] p-4 md:p-8"><div className="mx-auto max-w-5xl space-y-6"><Skeleton className="h-12 w-48"/><Skeleton className="h-64 w-full"/></div></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const openAdd = () => { setEditing(null); setAdmittingInquiryId(null); setForm(emptyForm); setFormError(""); setSuccess(false); setModalOpen(true); };
  const openEdit = (student: Student) => { setEditing(student); setAdmittingInquiryId(null); setForm({ full_name: student.full_name, phone: student.phone, guardian_phone: student.guardian_phone ?? "", school: student.school ?? "", branch: student.branch ?? "muktarpara", status: student.status }); setFormError(""); setSuccess(false); setModalOpen(true); };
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
    if (duplicateCheck.error) { setFormError("Could not check this phone number. Please try again."); setSaving(false); return; }
    if (duplicateCheck.data && duplicateCheck.data.id !== editing?.id) { setFormError("A student with this phone number already exists."); setSaving(false); return; }
    const result = editing ? await supabase.from("students").update(values).eq("id", editing.id) : await supabase.from("students").insert(values);
    if (result.error) { setFormError(result.error.code === "23505" ? "A student with this phone number already exists." : "Could not save this student. Please try again."); setSaving(false); return; }
    if (!editing && admittingInquiryId) {
      const { error: inquiryError } = await supabase.from("inquiries").update({ status: "admitted" }).eq("id", admittingInquiryId);
      if (inquiryError) setFormError("Student was saved, but the inquiry status could not be updated. Please update it from Inquiries.");
      else { setAdmittingInquiryId(null); window.dispatchEvent(new Event("inquiries:changed")); }
    }
    await loadStudents();
    setSuccess(!editing);
    if (editing) setModalOpen(false);
    setSaving(false);
  };

  return (
    <main className="min-h-screen overflow-x-clip bg-[var(--page-background)] pb-[calc(80px+env(safe-area-inset-bottom))] text-[var(--text-primary)] md:pb-8">
      <AdminNavigation/>
      <div className="mx-auto max-w-[1120px] space-y-6 px-4 py-5 md:px-6 md:py-8 lg:px-8">
        <PageHeader title="Students" subtitle="শিক্ষার্থী তালিকা" actions={
          <>
            <Button onClick={openAdd}><Plus size={20} strokeWidth={1.75}/>Add Student</Button>
            <Button variant="secondary" onClick={() => void signOut()}>Log out</Button>
          </>
        }/>
        <Card title="All students" action={<span className="text-[12px] text-[var(--text-secondary)]">Manage student records and status.</span>} className="min-w-0">
          <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2 md:grid-cols-[minmax(220px,1fr)_200px_180px]">
            <div className="relative">
              <Search aria-hidden="true" size={20} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"/>
              <Input id="student-search" aria-label="Search students by name or phone" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name or phone" className="pl-10"/>
            </div>
            <Button type="button" variant="secondary" onClick={() => setFiltersOpen(true)} className="md:hidden">
              <span className="inline-flex items-center gap-2"><Search size={20} strokeWidth={1.75}/>Filters</span>
            </Button>
            <div className="hidden gap-2 md:contents">
              <Select id="student-branch-filter" aria-label="Filter by branch" value={branchFilter} onChange={event => setBranchFilter(event.target.value)}>
                <option value="all">All branches</option>
                <option value="muktarpara">Muktarpara</option>
                <option value="satpai">Satpai</option>
                <option value="online">Online</option>
              </Select>
              <Select id="student-status-filter" aria-label="Filter by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="dropped">Dropped</option>
              </Select>
            </div>
          </div>
          {loadError && (
            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">
              <span className="flex items-center gap-2"><AlertCircle size={20} strokeWidth={1.75}/>{loadError}</span>
              <Button variant="ghost" onClick={() => void loadStudents()}>Retry</Button>
            </div>
          )}
          {loading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {[0,1,2,3].map(item => <Skeleton key={item} className="h-28"/>)}
            </div>
          ) : filteredStudents.length === 0 ? (
            <EmptyState title={students.length === 0 ? "No students yet" : "No matching students"} help={students.length === 0 ? "Add a student to get started." : "Try changing your search or filters."} action={students.length === 0 ? <Button variant="secondary" onClick={openAdd}><Plus size={20} strokeWidth={1.75}/>Add student</Button> : undefined}/>
          ) : (
            <ResponsiveList
              rows={filteredStudents.map(student => ({ ...student, statusBadge: <Badge tone={student.status === "active" ? "success" : "neutral"}>{statusLabels[student.status]}</Badge> }))}
              rowKey={student => student.id}
              primary="full_name"
              status="statusBadge"
              columns={[
                { key: "full_name", label: "Student" },
                { key: "phone", label: "Phone" },
                { key: "guardian_phone", label: "Guardian phone", render: student => student.guardian_phone || "—" },
                { key: "school", label: "School", render: student => student.school || "—" },
                { key: "branch", label: "Branch", render: student => <Badge tone="neutral">{student.branch ? branchLabels[student.branch] : "—"}</Badge> },
                { key: "statusBadge", label: "Status" },
                { key: "totalDue", label: "Due", align: "right", render: student => student.totalDue > 0 ? <Badge tone="danger">৳ {student.totalDue.toLocaleString("en-US")}</Badge> : `৳ ${student.totalDue.toLocaleString("en-US")}` }
              ]}
              actions={student => <Button variant="ghost" onClick={() => openEdit(student)}>Edit</Button>}
            />
          )}
          {!loading && filteredStudents.length > 0 && <p className="mt-4 text-[12px] text-[var(--text-muted)]">Showing {filteredStudents.length} of {students.length} students</p>}
        </Card>
      </div>

      <Modal open={filtersOpen} onOpenChange={setFiltersOpen} title="Student filters" description="Narrow the student list." footer={<Button variant="secondary" onClick={() => setFiltersOpen(false)}>Done</Button>}>
        <div className="space-y-4">
          <Select id="student-branch-filter-mobile" label="Branch" value={branchFilter} onChange={event => setBranchFilter(event.target.value)}>
            <option value="all">All branches</option>
            <option value="muktarpara">Muktarpara</option>
            <option value="satpai">Satpai</option>
            <option value="online">Online</option>
          </Select>
          <Select id="student-status-filter-mobile" label="Status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="dropped">Dropped</option>
          </Select>
        </div>
      </Modal>

      {modalOpen && (
        <div className="fixed inset-0 z-40 flex items-stretch justify-center bg-[var(--surface)] sm:items-center sm:bg-[var(--overlay-scrim)] sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) closeModal(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="student-form-title" className="flex h-[100dvh] w-full min-w-0 flex-col overflow-hidden bg-[var(--surface)] shadow-2xl sm:h-auto sm:max-h-[92dvh] sm:max-w-3xl sm:rounded-2xl sm:border sm:border-[var(--border)]">
            <header className="flex shrink-0 items-start justify-between border-b border-[var(--border)] px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-7 sm:pt-6">
              <div className="min-w-0">
                <h2 id="student-form-title" className="break-words text-[20px] font-semibold text-[var(--text-primary)]">{editing ? "Edit student" : "Add student"}</h2>
                <p className="mt-1 text-[14px] text-[var(--text-secondary)]">Enter the student details below.</p>
              </div>
              <button onClick={closeModal} aria-label="Close" className="ml-3 grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><X size={20} strokeWidth={1.75}/></button>
            </header>
            <form onSubmit={saveStudent} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-7">
                <div className="grid gap-4 md:grid-cols-2">
                  {editing && (
                    <Card className="md:col-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words text-[18px] font-semibold text-[var(--text-primary)]">{editing.full_name}</p>
                          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{editing.phone}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Badge tone="neutral">{form.branch ? branchLabels[form.branch] : "—"}</Badge>
                          <Badge tone={form.status === "active" ? "success" : "neutral"}>{statusLabels[form.status]}</Badge>
                        </div>
                      </div>
                    </Card>
                  )}
                  <Input label="Full name" required value={form.full_name} onChange={event => setForm({ ...form, full_name: event.target.value })} className="form-input" placeholder="Student name"/>
                  <Input label="Phone" required inputMode="numeric" maxLength={11} value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value.replace(/\D/g, "").slice(0, 11) })} className="form-input" placeholder="01XXXXXXXXX" helper="11 digits, starting with 01"/>
                  <Input label="Guardian phone" inputMode="numeric" maxLength={11} value={form.guardian_phone} onChange={event => setForm({ ...form, guardian_phone: event.target.value.replace(/\D/g, "").slice(0, 11) })} className="form-input" placeholder="01XXXXXXXXX"/>
                  <Input label="School" value={form.school} onChange={event => setForm({ ...form, school: event.target.value })} className="form-input" placeholder="School name"/>
                  <Select label="Branch" value={form.branch} onChange={event => setForm({ ...form, branch: event.target.value as Branch })}>
                    <option value="muktarpara">Muktarpara</option>
                    <option value="satpai">Satpai</option>
                    <option value="online">Online</option>
                  </Select>
                  {editing && (
                    <Select label="Status" value={form.status} onChange={event => setForm({ ...form, status: event.target.value as Status })}>
                      <option value="active">Active</option>
                      <option value="dropped">Dropped</option>
                    </Select>
                  )}
                </div>
                {editing && <StudentEnrollments studentId={editing.id} studentBranch={form.branch}/>}
                {formError && (
                  <div role="alert" className="flex items-start gap-2 rounded-lg border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] px-3 py-2.5 text-[14px] text-[var(--status-danger-text)]">
                    <AlertCircle size={20} strokeWidth={1.75} className="mt-0.5 shrink-0"/>
                    <span className="break-words">{formError}</span>
                  </div>
                )}
                {success && (
                  <div className="flex items-start gap-2 rounded-lg border border-[var(--status-success-text)]/20 bg-[var(--status-success-bg)] px-3 py-2.5 text-[14px] text-[var(--status-success-text)]">
                    <Check size={20} strokeWidth={1.75} className="mt-0.5 shrink-0"/>
                    <span className="break-words">Student added. Now create this student's login in Supabase using phone@binaryacademy.app</span>
                  </div>
                )}
              </div>
              <footer className="sticky bottom-0 flex shrink-0 gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-7">
                <Button type="button" variant="secondary" onClick={closeModal} className="flex-1">Cancel</Button>
                <Button type="submit" disabled={saving} loading={saving} className="flex-1">{saving ? "Saving…" : editing ? "Save changes" : "Save student"}</Button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

function FieldLabel({ children }: { children: string }) { return <label className="mb-1.5 block text-sm font-semibold text-slate-700">{children}</label>; }
function StatusBadge({ status }: { status: Status }) { return <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{statusLabels[status]}</span>; }
function StudentDue({ due }: { due: number }) { return <span className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold"><span>৳{due.toLocaleString()}</span>{due > 0 && <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700">Due</span>}</span>; }