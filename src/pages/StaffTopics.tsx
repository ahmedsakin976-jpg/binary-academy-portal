import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, Card, EmptyState, Input, PageHeader, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Topic = { id: string; name: string; sort_order: number; is_active: boolean; quizCount: number; examCount: number };
export default function StaffTopics() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  const [topics, setTopics] = useState<Topic[]>([]);
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [topicResult, questionResult, examResult] = await Promise.all([
      supabase.from("topics").select("id, name, sort_order, is_active").order("sort_order"),
      supabase.from("quiz_questions").select("topic_id"),
      supabase.from("exams").select("topic_id"),
    ]);
    const issue = topicResult.error || questionResult.error || examResult.error;
    if (issue) { setError(issue.message); setLoading(false); return; }
    const countBy = (rows: { topic_id: string | null }[]) => rows.reduce<Record<string, number>>((counts, row) => { if (row.topic_id) counts[row.topic_id] = (counts[row.topic_id] ?? 0) + 1; return counts; }, {});
    const questions = countBy(questionResult.data ?? []), exams = countBy(examResult.data ?? []);
    setTopics(((topicResult.data ?? []) as Omit<Topic, "quizCount" | "examCount">[]).map(topic => ({ ...topic, quizCount: questions[topic.id] ?? 0, examCount: exams[topic.id] ?? 0 })));
    setLoading(false);
  }, []);
  useEffect(() => { if (profile?.role === rolePath) void load(); }, [profile?.role, rolePath, load]);
  if (authLoading) return <Skeleton className="mx-auto h-64 max-w-3xl"/>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;
  const addTopic = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError("");
    const { error: issue } = await supabase.from("topics").insert({ name: name.trim(), sort_order: (topics.at(-1)?.sort_order ?? 0) + 1, is_active: true });
    if (issue) setError(issue.message); else { setName(""); await load(); }
    setSaving(false);
  };
  const saveName = async (topic: Topic) => {
    setSaving(true); setError("");
    const { error: issue } = await supabase.from("topics").update({ name: renameValue.trim() }).eq("id", topic.id);
    if (issue) setError(issue.message); else { setRenaming(""); await load(); }
    setSaving(false);
  };
  const shift = async (topic: Topic, direction: -1 | 1) => {
    const index = topics.findIndex(item => item.id === topic.id), neighbor = topics[index + direction];
    if (!neighbor) return;
    const [first, second] = await Promise.all([supabase.from("topics").update({ sort_order: neighbor.sort_order }).eq("id", topic.id), supabase.from("topics").update({ sort_order: topic.sort_order }).eq("id", neighbor.id)]);
    if (first.error || second.error) setError(first.error?.message ?? second.error?.message ?? "Could not reorder topics."); else await load();
  };
  const toggleActive = async (topic: Topic) => {
    setError(""); const { error: issue } = await supabase.from("topics").update({ is_active: !topic.is_active }).eq("id", topic.id);
    if (issue) setError(issue.message); else await load();
  };
  return <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 md:px-6 md:py-8"><PageHeader title="Topics"/><Card title="Add topic"><form className="flex flex-col gap-3 sm:flex-row" onSubmit={event => void addTopic(event)}><Input label="Topic name" required value={name} onChange={event => setName(event.target.value)}/><Button type="submit" loading={saving} className="sm:mt-6"><Plus size={18}/>Add topic</Button></form></Card>{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}{loading ? <div className="space-y-2">{[1,2,3].map(item => <Skeleton key={item} className="h-20"/>)}</div> : topics.length === 0 ? <EmptyState title="No topics yet" help="Add a topic to organize quiz questions and exams."/> : <div className="space-y-3">{topics.map((topic, index) => <Card key={topic.id} className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0 flex-1">{renaming === topic.id ? <div className="flex flex-wrap gap-2"><Input aria-label="Rename topic" value={renameValue} onChange={event => setRenameValue(event.target.value)}/><Button disabled={saving || !renameValue.trim()} onClick={() => void saveName(topic)}>Save</Button><Button variant="secondary" onClick={() => setRenaming("")}>Cancel</Button></div> : <><h2 className="font-semibold">{topic.name} {!topic.is_active && <span className="text-[12px] text-[var(--text-muted)]">· Inactive</span>}</h2><p className="text-[14px] text-[var(--text-secondary)]">{topic.quizCount} quiz questions · {topic.examCount} exams</p></>}</div><div className="flex flex-wrap gap-1"><Button variant="ghost" aria-label={`Move ${topic.name} up`} disabled={!index} onClick={() => void shift(topic, -1)}><ArrowUp size={18}/></Button><Button variant="ghost" aria-label={`Move ${topic.name} down`} disabled={index === topics.length - 1} onClick={() => void shift(topic, 1)}><ArrowDown size={18}/></Button>{renaming !== topic.id && <Button variant="secondary" onClick={() => { setRenaming(topic.id); setRenameValue(topic.name); }}>Rename</Button>}<Button variant={topic.is_active ? "danger" : "secondary"} onClick={() => void toggleActive(topic)}>{topic.is_active ? "Deactivate" : "Activate"}</Button></div></div></Card>)}</div>}</div>;
}
