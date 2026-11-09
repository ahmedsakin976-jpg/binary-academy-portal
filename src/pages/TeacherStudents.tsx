import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Card, EmptyState, Input, PageHeader, ResponsiveList, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Row = { student_id: string; full_name: string; student_code: string | null; batch_id: string; batch_name: string };
export default function TeacherStudents() {
  const { user, profile, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<Row[]>([]); const [query, setQuery] = useState(""); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const load = async () => { setLoading(true); setError(""); const [roster, batches] = await Promise.all([supabase.from("batch_roster").select("batch_id, student_id, full_name").order("full_name"), supabase.from("batches").select("id, name")]); if (roster.error || batches.error) { setError(roster.error?.message ?? batches.error?.message ?? "Could not load students."); setLoading(false); return; } const ids = [...new Set((roster.data ?? []).map(row => row.student_id))]; const codes = ids.length ? await supabase.from("students").select("id, student_code").in("id", ids) : { data: [], error: null }; if (codes.error) { setError(codes.error.message); setLoading(false); return; } const names = new Map((batches.data ?? []).map(row => [row.id, row.name])); const codeById = new Map((codes.data ?? []).map(row => [row.id, row.student_code])); setRows((roster.data ?? []).map(row => ({ ...row, student_code: codeById.get(row.student_id) ?? null, batch_name: names.get(row.batch_id) ?? "Batch unavailable" }))); setLoading(false); };
  useEffect(() => { if (profile?.role === "teacher") void load(); }, [profile?.role]);
  const visible = useMemo(() => { const term = query.trim().toLowerCase(); return rows.filter(row => `${row.full_name} ${row.student_code ?? ""} ${row.batch_name}`.toLowerCase().includes(term)).filter((row,index,list) => list.findIndex(item => item.student_id === row.student_id && item.batch_id === row.batch_id) === index); }, [rows, query]);
  if (authLoading) return <Skeleton className="mx-auto h-64 max-w-5xl"/>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "teacher") return <Navigate to={`/${profile.role}`} replace/>;
  const data = visible.map(row => ({ ...row, link: <Link className="font-semibold text-[var(--accent-700)]" to={`/teacher/students/${row.student_id}`}>{row.full_name}</Link> }));
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 md:px-6 md:py-8"><PageHeader title="Students"/><Card><Input label="Search students" placeholder="Name, student code or batch" value={query} onChange={event => setQuery(event.target.value)}/></Card>{error && <div role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{error}<button className="ml-2 underline" onClick={() => void load()}>Retry</button></div>}{loading ? <Skeleton className="h-56"/> : data.length ? <ResponsiveList rows={data} rowKey={row => `${row.student_id}-${row.batch_id}`} primary="link" columns={[{ key: "link", label: "Student" }, { key: "student_code", label: "Student code", render: row => row.student_code ? <Badge>{row.student_code}</Badge> : "—" }, { key: "batch_name", label: "Batch" }]} /> : <EmptyState title={query ? "No matching students" : "No students in your batches"} help={query ? "Try a different name, code or batch." : "Students appear here when assigned to a batch."}/>}</main>;
}
