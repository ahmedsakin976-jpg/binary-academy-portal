import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Award } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { useStudentPortal } from "@/student/StudentPortal";
import { Badge, Card, EmptyState, PageHeader, Skeleton } from "@/components/design-system";
import { formatDhakaDate } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Result = { exam_id: string; title: string; exam_date: string; batch_id: string; total_marks: number; marks: number | null; is_absent: boolean; my_rank: number | null; participants: number | null; class_average: number | null; highest: number | null };

export default function StudentResults() {
  const { user, profile } = useAuth();
  const { data: portalData } = useStudentPortal();
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (profile?.role !== "student") return;
    if (!portalData.student?.id) { setLoading(false); return; }
    let active = true;
    const load = async () => {
      setLoading(true); setError("");
      const { data, error: resultError } = await supabase.rpc("student_exam_results", { p_student_id: portalData.student!.id });
      if (!active) return;
      if (resultError) setError(resultError.message);
      else { const rows = (data ?? []) as Result[]; setResults(rows.sort((a, b) => Date.parse(b.exam_date) - Date.parse(a.exam_date))); }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [profile?.role, portalData.student?.id]);

  const chartItems = useMemo(() => results.filter(row => !row.is_absent && row.marks !== null).reverse(), [results]);
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  return <div className="space-y-5">
    <PageHeader title="Exam results"/>
    {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-28 w-full"/>)}</div> : results.length === 0 ? <EmptyState title="No published results" help="Published exam results will appear here." icon={Award}/> : <>
      {chartItems.length > 0 && <Card title="Percentage over time" className="space-y-4"><div className="flex h-44 items-end gap-2 overflow-x-auto border-b border-[var(--border)] px-1">{chartItems.map(result => { const percentage = Math.max(0, Math.min(100, Number(result.marks) / Number(result.total_marks) * 100)); return <div key={result.exam_id} className="flex h-full min-w-12 flex-1 flex-col items-center justify-end gap-1"><span className="text-[12px] text-[var(--text-secondary)]">{percentage.toFixed(0)}%</span><div aria-label={`${result.title}: ${percentage.toFixed(1)} percent`} className="w-full max-w-12 rounded-t-md bg-[var(--accent-600)]" style={{ height: `${Math.max(3, percentage)}%` }}/><span className="max-w-20 truncate text-[10px] text-[var(--text-muted)]">{formatDhakaDate(result.exam_date)}</span></div>; })}</div><p className="text-[12px] text-[var(--text-muted)]">Older exams are shown first.</p></Card>}
      <div className="space-y-3">{results.map(result => <Card key={result.exam_id} className="space-y-3"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="break-words text-[18px] font-semibold">{result.title}</h2><p className="mt-1 text-[14px] text-[var(--text-secondary)]">{formatDhakaDate(result.exam_date)}</p></div>{result.is_absent ? <Badge tone="warning">Absent</Badge> : <Badge tone="success">{result.marks ?? "—"} / {result.total_marks}</Badge>}</div>
        {!result.is_absent && result.marks !== null && <div className="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-4"><div><p className="text-[12px] text-[var(--text-muted)]">Percentage</p><p className="font-semibold">{(Number(result.marks) / Number(result.total_marks) * 100).toFixed(1)}%</p></div><div><p className="text-[12px] text-[var(--text-muted)]">Rank</p><p className="inline-flex items-center gap-1 font-semibold"><Award size={16}/>{result.my_rank && result.participants ? `${result.my_rank} of ${result.participants}` : "—"}</p></div><div><p className="text-[12px] text-[var(--text-muted)]">Class average</p><p className="font-semibold">{result.class_average ?? "—"}</p></div><div><p className="text-[12px] text-[var(--text-muted)]">Highest</p><p className="font-semibold">{result.highest ?? "—"}</p></div></div>}
      </Card>)}</div>
    </>}
  </div>;
}
