import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { UserRound } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import StudentEnrollments from "@/components/StudentEnrollments";
import { Badge, Button, Card, EmptyState, Skeleton, Tabs } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Student = { id: string; full_name: string; phone: string; student_code: string | null; guardian_name: string | null; guardian_phone: string | null; school: string | null; ssc_year: number | null; address: string | null; branch: "muktarpara" | "satpai" | "online" | null; status: "active" | "dropped"; created_at: string | null };
type Enrollment = { id: string; batch_id: string; course_id: string; total_fee: number; status: string; enrolled_on: string | null; batch?: { name: string; branch: string | null; class_time: string | null } | null; course?: { name: string } | null };
const labels = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const date = (value: string | null) => value ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value)) : "—";

export default function AdminStudentDetail() {
 const { user, profile, loading: authLoading } = useAuth(); const { id } = useParams();
 const [student, setStudent] = useState<Student | null>(null); const [enrollments, setEnrollments] = useState<Enrollment[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [tab, setTab] = useState(window.location.hash.slice(1) || "overview");
 const load = useCallback(async () => { setLoading(true); setError("");
   const { data, error: studentError } = await supabase.from("students").select("id, full_name, phone, student_code, guardian_name, guardian_phone, school, ssc_year, address, branch, status, created_at").eq("id", id).maybeSingle();
   if (studentError) { setError("Could not load this student."); setLoading(false); return; } if (!data) { setStudent(null); setLoading(false); return; }
   setStudent(data as Student);
   const { data: rows, error: enrollError } = await supabase.from("enrollments").select("id, batch_id, course_id, total_fee, status, enrolled_on, batches(name, branch, class_time), courses(name)").eq("student_id", id).eq("status", "active").order("enrolled_on", { ascending: false });
   if (enrollError) setError("Could not load enrollment details."); else setEnrollments((rows ?? []) as unknown as Enrollment[]); setLoading(false);
 }, [id]);
 useEffect(() => { if (profile?.role === "admin") void load(); }, [profile?.role, load]);
 useEffect(() => { const update = () => setTab(window.location.hash.slice(1) || "overview"); window.addEventListener("hashchange", update); return () => window.removeEventListener("hashchange", update); }, []);
 if (authLoading) return <main className="mx-auto max-w-[1120px] space-y-4 px-4 py-5"><Skeleton className="h-24 w-full"/><Skeleton className="h-64 w-full"/></main>;
 if (!user || !profile) return <Navigate to="/" replace/>; if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;
 const tabs = [{ value: "overview", label: "Overview" }, { value: "enrollment", label: "Enrollment" }, { value: "attendance", label: "Attendance" }, { value: "fees", label: "Fees" }, { value: "login", label: "Login" }];
 const changeTab = (value: string) => { window.location.hash = value; setTab(value); };
 if (loading) return <main className="mx-auto max-w-[1120px] space-y-4 px-4 py-5"><Skeleton className="h-24 w-full"/><Skeleton className="h-64 w-full"/></main>;
 return <main className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
   <Link to="/admin/students" className="inline-flex min-h-11 items-center text-[14px] font-medium text-[var(--accent-700)]">← Students</Link>
   {error && <div role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}<Button variant="ghost" onClick={() => void load()}>Retry</Button></div>}
   {!student ? <EmptyState title="Student not found" help="This student may have been removed."/> : <>
    <Card className="flex flex-wrap items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)]"><UserRound size={24}/></span><div className="min-w-0"><h1 className="break-words text-[20px] font-semibold text-[var(--text-primary)]">{student.full_name}</h1><div className="mt-1 flex flex-wrap items-center gap-2"><code className="rounded-md bg-[var(--surface-subtle)] px-2 py-1 font-mono text-[12px] text-[var(--text-secondary)]">{student.student_code || "—"}</code><Badge tone={student.status === "dropped" ? "warning" : enrollments.length ? "success" : "neutral"}>{student.status === "dropped" ? "Dropped" : enrollments.length ? "Enrolled" : "Not enrolled"}</Badge></div></div></div><Button variant="secondary" onClick={() => window.location.assign(`/admin/students?student=${encodeURIComponent(student.id)}`)}>Edit</Button></Card>
    <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden"><Tabs value={tab} onChange={changeTab} items={tabs}/></div>
    {tab === "overview" && <div className="grid gap-4 lg:grid-cols-2"><Card title="Details"><dl className="space-y-3">{[["Student phone",student.phone],["Guardian",student.guardian_name],["Guardian phone",student.guardian_phone],["School / college",student.school],["SSC year",student.ssc_year],["Branch",student.branch ? labels[student.branch] : null],["Address",student.address],["Registered",date(student.created_at)]].map(([label,value])=><div key={label} className="flex justify-between gap-4 border-b border-[var(--border)] pb-2 text-[14px]"><dt className="text-[var(--text-muted)]">{label}</dt><dd className="break-words text-right text-[var(--text-primary)]">{value || "—"}</dd></div>)}</dl></Card><Card title="Enrollment">{enrollments.length ? <div className="space-y-3">{enrollments.map(row=><article key={row.id} className="rounded-xl border border-[var(--border)] p-4"><div className="flex justify-between gap-3"><p className="font-medium">{row.batch?.name ?? "Batch"} · {row.batch?.branch ? labels[row.batch.branch as keyof typeof labels] : "—"}</p><Badge tone="success">Active</Badge></div><p className="mt-2 text-[14px] text-[var(--text-secondary)]">{row.batch?.class_time || "—"}</p><p className="mt-2 text-[14px]">{row.course?.name ?? "Course"} · ৳ {Number(row.total_fee).toLocaleString("en-US")}</p><p className="mt-2 text-[12px] text-[var(--text-muted)]">Enrolled on {date(row.enrolled_on)}</p></article>)}</div> : <EmptyState title="Not enrolled in a batch" action={<Button onClick={() => changeTab("enrollment")}>Enroll</Button>}/>}</Card></div>}
    {tab === "enrollment" && <Card><StudentEnrollments studentId={student.id} studentBranch={student.branch}/></Card>}
    {["attendance","fees","login"].includes(tab) && <EmptyState title="Coming soon"/>}
   </>}
 </main>;
}
