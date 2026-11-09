import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Card, EmptyState, Skeleton, Tabs } from "@/components/design-system";
import { StudentPerformanceTab } from "@/components/insights/StudentInsights";
import { supabase } from "@/lib/supabase";

type StudentRow = { student_id: string; full_name: string; batch_id: string; batch_name: string; student_code: string | null };
export default function TeacherStudentDetail() {
  const { user, profile, loading: authLoading } = useAuth(); const { id } = useParams();
  const [student, setStudent] = useState<StudentRow | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [tab, setTab] = useState("performance");
  useEffect(() => { if (!id || profile?.role !== "teacher") return; let active = true; setLoading(true); setError(""); const load = async () => { const { data, error: rosterError } = await supabase.from("batch_roster").select("student_id, full_name, batch_id").eq("student_id", id); if (rosterError) { if (active) { setError(rosterError.message); setLoading(false); } return; } if (!data?.length) { if (active) { setStudent(null); setLoading(false); } return; } const first = data[0]; const [batch, code] = await Promise.all([supabase.from("batches").select("id, name").eq("id", first.batch_id).maybeSingle(), supabase.from("students").select("student_code").eq("id", id).maybeSingle()]); if (!active) return; if (batch.error || code.error) setError(batch.error?.message ?? code.error?.message ?? "Could not load student."); else setStudent({ ...first, batch_name: batch.data?.name ?? "Batch unavailable", student_code: code.data?.student_code ?? null }); setLoading(false); }; void load(); return () => { active = false; }; }, [id, profile?.role]);
  if (authLoading || loading) return <main className="mx-auto max-w-5xl space-y-4 px-4 py-6"><Skeleton className="h-24"/><Skeleton className="h-48"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "teacher") return <Navigate to={`/${profile.role}`} replace/>;
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 md:px-6 md:py-8"><Link to="/teacher/students" className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--accent-700)]">← Students</Link>{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{error}</p>}{!student ? <EmptyState title="Student not found" help="This student may not belong to one of your batches."/> : <><Card><h1 className="text-2xl font-semibold text-[var(--text-primary)]">{student.full_name}</h1><div className="mt-2 flex flex-wrap gap-2"><Badge>{student.student_code ?? "No student code"}</Badge><Badge tone="info">{student.batch_name}</Badge></div></Card><Tabs value={tab} onChange={setTab} items={[{ value: "performance", label: "Performance" }, { value: "notes", label: "Notes" }, { value: "goals", label: "Goals" }, { value: "report", label: "Report" }]}/>{tab === "performance" ? <StudentPerformanceTab studentId={student.student_id} audience="staff"/> : <Card><EmptyState title={`${tab[0].toUpperCase()}${tab.slice(1)} coming later`}/></Card>}</>}</main>;
}
