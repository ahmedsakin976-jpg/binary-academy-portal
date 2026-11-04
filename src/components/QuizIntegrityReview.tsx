import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Badge, Button, Card, EmptyState, Input, Modal, ResponsiveList, Skeleton } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type IntegrityRow = { attempt_id: string; student_name: string; status: string; score: number; penalty: number; penalty_reason: string | null; time_seconds: number; away_count: number; away_seconds: number; fast_correct: number; answered: number };
type SimilarPair = { attempt_a: string; attempt_b: string; student_a: string; student_b: string; both_wrong: number; same_wrong: number };
type AuditRow = { action: string; student_id: string | null; details: unknown; created_at: string; student_name: string };

function formatTime(seconds: number) { const mins = Math.floor(Math.max(0, seconds) / 60); return `${mins}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`; }

export default function QuizIntegrityReview({ quizId, isAdmin, onPenaltySaved }: { quizId: string; isAdmin: boolean; onPenaltySaved: () => Promise<void> }) {
  const [rows, setRows] = useState<IntegrityRow[]>([]);
  const [pairs, setPairs] = useState<SimilarPair[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({ report: "", pairs: "", audit: "" });
  const [sortByFast, setSortByFast] = useState(false);
  const [target, setTarget] = useState<IntegrityRow | null>(null);
  const [marks, setMarks] = useState("0");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [reportResult, pairResult, auditResult] = await Promise.all([
      supabase.rpc("quiz_integrity_report", { p_quiz_id: quizId }),
      supabase.rpc("quiz_similar_pairs", { p_quiz_id: quizId }),
      supabase.from("quiz_audit_log").select("action, student_id, details, created_at").eq("quiz_id", quizId).order("created_at", { ascending: false }),
    ]);
    const auditRows = (auditResult.data ?? []) as Omit<AuditRow, "student_name">[];
    const ids = [...new Set(auditRows.flatMap(row => row.student_id ? [row.student_id] : []))];
    const namesResult = ids.length ? await supabase.from("students").select("id, full_name").in("id", ids) : { data: [], error: null };
    setErrors({ report: reportResult.error?.message ?? "", pairs: pairResult.error?.message ?? "", audit: auditResult.error?.message ?? namesResult.error?.message ?? "" });
    setRows((reportResult.data ?? []) as IntegrityRow[]);
    setPairs((pairResult.data ?? []) as SimilarPair[]);
    if (!auditResult.error && !namesResult.error) {
      const names = new Map((namesResult.data ?? []).map(row => [row.id, row.full_name]));
      setAudit(auditRows.map(row => ({ ...row, student_name: row.student_id ? names.get(row.student_id) ?? "Student" : "—" })));
    }
    setLoading(false);
  }, [quizId]);
  useEffect(() => { void load(); }, [load]);

  const sortedRows = useMemo(() => [...rows].sort((a, b) => sortByFast ? b.fast_correct - a.fast_correct : b.away_seconds - a.away_seconds), [rows, sortByFast]);
  const applyPenalty = async () => {
    const penalty = Number(marks);
    if (!Number.isFinite(penalty) || penalty < 0) { setFormError("Marks to deduct must be 0 or more."); return; }
    if (reason.trim().length < 5) { setFormError("Reason must be at least 5 characters."); return; }
    if (!target) return;
    setSaving(true); setFormError("");
    const { error } = await supabase.rpc("admin_quiz_set_penalty", { p_attempt_id: target.attempt_id, p_penalty: penalty, p_reason: reason.trim() });
    if (error) setFormError(error.message);
    else { setTarget(null); await load(); await onPenaltySaved(); }
    setSaving(false);
  };

  return <Card title="Integrity review" action={<Button variant="secondary" onClick={() => setSortByFast(value => !value)}>Sort by {sortByFast ? "time away" : "fast correct"}</Button>}>
    <p className="mb-4 text-[14px] text-[var(--text-secondary)]">These are signals, not proof. Calls and notifications also count as leaving the screen.</p>
    {loading ? <div className="space-y-2">{[0,1].map(item => <Skeleton key={item} className="h-16 w-full"/>)}</div> : errors.report ? <p role="alert" className="flex items-center gap-2 text-sm text-[var(--status-danger-text)]"><AlertCircle size={18}/>{errors.report}<Button variant="ghost" onClick={() => void load()}>Retry</Button></p> : rows.length === 0 ? <EmptyState title="No integrity signals" help="No attempt report is available for this quiz."/> : <ResponsiveList rows={sortedRows} rowKey={row => row.attempt_id} primary="student_name" columns={[{ key: "student_name", label: "Student" }, { key: "score", label: "Score", align: "right" }, { key: "time_seconds", label: "Time taken", align: "right", render: row => formatTime(row.time_seconds) }, { key: "away_count", label: "Screen leaves", render: row => `Left screen ${row.away_count} times (${row.away_seconds} s)` }, { key: "fast_correct", label: "Fast correct answers", render: row => `Fast correct answers ${row.fast_correct}` }, { key: "penalty", label: "Penalty", render: row => <Badge tone={row.penalty > 0 ? "warning" : "neutral"}>{row.penalty > 0 ? `-${row.penalty} marks` : "None"}</Badge> }]} actions={isAdmin ? row => row.status === "submitted" ? <Button variant="secondary" onClick={() => { setTarget(row); setMarks(String(row.penalty ?? 0)); setReason(row.penalty_reason ?? ""); setFormError(""); }}>Set penalty</Button> : null : undefined}/>}
    <div className="mt-5 border-t border-[var(--border)] pt-4"><h3 className="mb-3 font-semibold">Same wrong answers</h3>{errors.pairs ? <p role="alert" className="text-sm text-[var(--status-danger-text)]">{errors.pairs}</p> : pairs.length === 0 ? <p className="text-sm text-[var(--text-muted)]">No similar wrong-answer patterns found.</p> : <div className="space-y-2">{pairs.map((pair,index)=><p key={`${pair.attempt_a}-${pair.attempt_b}-${index}`} className="rounded-lg border border-[var(--border)] p-3 text-sm">{pair.student_a} and {pair.student_b}: gave the same wrong answer on {pair.same_wrong} of {pair.both_wrong} shared wrong questions</p>)}</div>}<p className="mt-3 text-xs text-[var(--text-muted)]">Matching answers can happen by chance.</p></div>
    <details className="mt-5 border-t border-[var(--border)] pt-4"><summary className="min-h-11 cursor-pointer font-semibold">Audit log</summary>{errors.audit ? <p role="alert" className="mt-3 text-sm text-[var(--status-danger-text)]">{errors.audit}</p> : audit.length === 0 ? <p className="mt-3 text-sm text-[var(--text-muted)]">No audit events recorded.</p> : <div className="mt-3 space-y-2">{audit.map((row,index)=><article key={`${row.created_at}-${index}`} className="rounded-lg border border-[var(--border)] p-3 text-sm"><p className="font-medium">{row.action} · {row.student_name}</p><p className="mt-1 break-words text-[var(--text-secondary)]">{typeof row.details === "string" ? row.details : JSON.stringify(row.details ?? "—")}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{formatDhakaTimestamp(row.created_at)}</p></article>)}</div>}</details>
    <Modal open={!!target} onOpenChange={open => { if (!open) setTarget(null); }} title="Set manual penalty" description={`Set marks to deduct for ${target?.student_name ?? "this student"}. Use 0 to remove an existing penalty.`} footer={<><Button variant="secondary" onClick={() => setTarget(null)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void applyPenalty()} loading={saving}>Confirm penalty</Button></>}><div className="space-y-4"><Input label="Marks to deduct" type="number" min="0" step="any" value={marks} onChange={event => setMarks(event.target.value)}/><Input label="Reason" value={reason} onChange={event => setReason(event.target.value)} helper="At least 5 characters"/>{formError && <p role="alert" className="text-sm text-[var(--status-danger-text)]">{formError}</p>}</div></Modal>
  </Card>;
}
