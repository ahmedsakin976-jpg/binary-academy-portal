import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, Download, Pencil, Plus, Save, Trophy, Users, FileSpreadsheet, CheckCircle2, XCircle, Search, Medal } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, Checkbox, ConfirmDialog, EmptyState, Input, Modal, Select, Skeleton } from "@/components/design-system";
import { formatDhakaDate } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

type Role = "admin" | "teacher";
type Batch = { id: string; name: string };
type Topic = { id: string; name: string; is_active: boolean; sort_order: number };
type Exam = { id: string; batch_id: string; title: string; exam_date: string; total_marks: number; published: boolean; topic_id: string | null; exam_type: "mcq" | "written" | "practical" | "mixed" };
type Roster = { batch_id: string; student_id: string; full_name: string; phone: string };
type SavedResult = { id: string; exam_id: string; student_id: string; marks: number | null; is_absent: boolean; note: string | null };
type MarkRow = { student_id: string; full_name: string; phone: string; marks: string; is_absent: boolean; note: string | null };
type RankedRow = MarkRow & { numericMarks: number; rank: number };
type ExamForm = { batch_id: string; title: string; exam_date: string; total_marks: string; topic_id: string; exam_type: Exam["exam_type"] };

const emptyExam: ExamForm = { batch_id: "", title: "", exam_date: "", total_marks: "100", topic_id: "", exam_type: "mixed" };
function csvCell(value: string | number) { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }

export default function StaffExams() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  
  const [batches, setBatches] = useState<Batch[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [batchId, setBatchId] = useState("");
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  
  const [roster, setRoster] = useState<Roster[]>([]);
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [savedMarks, setSavedMarks] = useState<MarkRow[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [marksLoading, setMarksLoading] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);
  const [savingExam, setSavingExam] = useState(false);
  const [error, setError] = useState("");
  
  const [examModal, setExamModal] = useState(false);
  const [examForm, setExamForm] = useState<ExamForm>(emptyExam);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [publishTarget, setPublishTarget] = useState<Exam | null>(null);
  const [publishSaving, setPublishSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const loadBatches = useCallback(async () => {
    const [batchResult, topicResult] = await Promise.all([supabase.from("batches").select("id, name").order("name"), supabase.from("topics").select("id, name, is_active, sort_order").eq("is_active", true).order("sort_order")]);
    if (batchResult.error || topicResult.error) setError(batchResult.error?.message ?? topicResult.error?.message ?? "Could not load form data.");
    else { const rows = (batchResult.data ?? []) as Batch[]; setBatches(rows); setTopics((topicResult.data ?? []) as Topic[]); setBatchId(current => current || rows[0]?.id || ""); }
  }, []);

  const loadExams = useCallback(async () => {
    if (!batchId) { setExams([]); setSelectedExam(null); setLoading(false); return; }
    setLoading(true); setError("");
    const { data, error: queryError } = await supabase.from("exams").select("id, batch_id, title, exam_date, total_marks, published, topic_id, exam_type").eq("batch_id", batchId).order("exam_date", { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      const rows = (data ?? []) as Exam[];
      setExams(rows);
      setSelectedExam(current => current?.batch_id === batchId ? rows.find(row => row.id === current.id) ?? null : null);
    }
    setLoading(false);
  }, [batchId]);

  const loadMarks = useCallback(async (exam: Exam) => {
    setMarksLoading(true); setError(""); setRoster([]); setMarks([]); setSavedMarks([]);
    const [rosterResult, resultResult] = await Promise.all([
      supabase.from("batch_roster").select("batch_id, student_id, full_name, phone").eq("batch_id", exam.batch_id).order("full_name"),
      supabase.from("exam_results").select("id, exam_id, student_id, marks, is_absent, note").eq("exam_id", exam.id),
    ]);
    if (rosterResult.error || resultResult.error) { setError(rosterResult.error?.message ?? resultResult.error?.message ?? "Could not load exam marks."); setMarksLoading(false); return; }
    
    const rosterRows = (rosterResult.data ?? []) as Roster[];
    const savedRows = (resultResult.data ?? []) as SavedResult[];
    setRoster(rosterRows);
    
    const loadedMarks = rosterRows.map(student => {
      const saved = savedRows.find(row => row.student_id === student.student_id);
      return { student_id: student.student_id, full_name: student.full_name, phone: student.phone, marks: saved?.marks == null ? "" : String(saved.marks), is_absent: saved?.is_absent ?? false, note: saved?.note ?? null };
    });
    
    setMarks(loadedMarks);
    setSavedMarks(loadedMarks);
    setMarksLoading(false);
  }, []);

  useEffect(() => { if (profile?.role === rolePath) void loadBatches(); }, [profile?.role, rolePath, loadBatches]);
  useEffect(() => { if (profile?.role === rolePath) void loadExams(); }, [profile?.role, rolePath, loadExams]);
  useEffect(() => { if (selectedExam && profile?.role === rolePath) void loadMarks(selectedExam); }, [selectedExam, profile?.role, rolePath, loadMarks]);

  const ranked = useMemo(() => {
    const rows = savedMarks.filter(row => !row.is_absent && row.marks.trim() !== "" && Number.isFinite(Number(row.marks))).map(row => ({ ...row, numericMarks: Number(row.marks), rank: 0 })).sort((a, b) => b.numericMarks - a.numericMarks || a.full_name.localeCompare(b.full_name));
    let lastMarks: number | null = null; let rank = 0;
    return rows.map((row, index) => { if (row.numericMarks !== lastMarks) rank = index + 1; lastMarks = row.numericMarks; return { ...row, rank }; });
  }, [savedMarks]);

  const average = ranked.length ? ranked.reduce((total, row) => total + row.numericMarks, 0) / ranked.length : null;
  const rankByStudent = new Map(ranked.map(row => [row.student_id, row.rank]));
  const enteredCount = marks.filter(row => row.is_absent || row.marks.trim() !== "").length;
  const missingCount = Math.max(0, roster.length - enteredCount);

  // Filter marks for UI based on search query
  const filteredMarks = marks.filter(m => m.full_name.toLowerCase().includes(searchQuery.toLowerCase()) || m.phone.includes(searchQuery));

  if (authLoading) return <div className="mx-auto max-w-7xl px-4 py-8"><Skeleton className="h-[200px] w-full rounded-[2.5rem]" /></div>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;

  const startCreate = () => { setEditingExam(null); setExamForm({ ...emptyExam, batch_id: batchId }); setError(""); setExamModal(true); };
  const startEdit = (exam: Exam) => { setEditingExam(exam); setExamForm({ batch_id: exam.batch_id, title: exam.title, exam_date: exam.exam_date.slice(0, 10), total_marks: String(exam.total_marks), topic_id: exam.topic_id ?? "", exam_type: exam.exam_type ?? "mixed" }); setError(""); setExamModal(true); };

  const saveExam = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setSavingExam(true);
    const totalMarks = Number(examForm.total_marks);
    if (!Number.isFinite(totalMarks) || totalMarks <= 0) { setError("Total marks must be greater than zero."); setSavingExam(false); return; }
    
    const values = { batch_id: examForm.batch_id, title: examForm.title.trim(), exam_date: examForm.exam_date, total_marks: totalMarks, topic_id: examForm.topic_id || null, exam_type: examForm.exam_type };
    const result = editingExam ? await supabase.from("exams").update(values).eq("id", editingExam.id) : await supabase.from("exams").insert({ ...values, published: false });
    
    if (result.error) { setError(result.error.message); setSavingExam(false); return; }
    setSavingExam(false); setExamModal(false); await loadExams();
  };

  const updateMark = (studentId: string, update: Partial<Pick<MarkRow, "marks" | "is_absent">>) => setMarks(rows => rows.map(row => row.student_id === studentId ? { ...row, ...update, ...(update.is_absent ? { marks: "" } : {}) } : row));

  const saveMarks = async () => {
    if (!selectedExam) return;
    setSavingMarks(true); setError("");
    const invalid = marks.find(row => !row.is_absent && row.marks.trim() !== "" && !Number.isFinite(Number(row.marks)));
    if (invalid) { setError(`Enter a valid mark for ${invalid.full_name}.`); setSavingMarks(false); return; }
    
    const rows = marks.map(row => ({ exam_id: selectedExam.id, student_id: row.student_id, marks: row.is_absent || row.marks.trim() === "" ? null : Number(row.marks), is_absent: row.is_absent, note: row.note }));
    const { error: saveError } = await supabase.from("exam_results").upsert(rows, { onConflict: "exam_id,student_id" });
    
    if (saveError) setError(saveError.message);
    else { toast.success("Marks saved successfully"); await loadMarks(selectedExam); }
    setSavingMarks(false);
  };

  const publish = async () => {
    if (!publishTarget) return;
    setPublishSaving(true); setError("");
    const { error: publishError } = await supabase.from("exams").update({ published: !publishTarget.published }).eq("id", publishTarget.id);
    if (publishError) setError(publishError.message);
    else {
      toast.success(publishTarget.published ? "Results unpublished" : "Results published to students");
      setExams(rows => rows.map(row => row.id === publishTarget.id ? { ...row, published: !publishTarget.published } : row));
      setSelectedExam(current => current?.id === publishTarget.id ? { ...current, published: !publishTarget.published } : current);
    }
    setPublishSaving(false); setPublishTarget(null);
  };

  const exportCsv = () => {
    if (!selectedExam) return;
    const rankMap = new Map(ranked.map(row => [row.student_id, row.rank]));
    const csvRows = [["Student", "Phone", "Marks", "Total marks", "Rank", "Status", "Note"], ...savedMarks.map(row => [row.full_name, row.phone, row.is_absent ? "" : row.marks, selectedExam.total_marks, rankMap.get(row.student_id) ?? "", row.is_absent ? "Absent" : row.marks.trim() ? "Entered" : "Missing", row.note ?? ""] as (string | number)[])];
    const csv = csvRows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${selectedExam.title.replace(/[^a-zA-Z0-9-]+/g, "-")}-results.csv`; anchor.click(); URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50/50 pb-24">
      
      {/* Premium Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 bg-white/90 backdrop-blur-md p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] animate-in fade-in slide-in-from-top-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Exams</h1>
          <p className="text-xs font-bold text-slate-400 mt-2 uppercase tracking-widest">Manage marks & results</p>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          <select value={batchId} onChange={e => { setBatchId(e.target.value); setSelectedExam(null); }} className="w-full sm:w-64 px-4 h-12 bg-slate-50 border-transparent rounded-xl text-sm font-bold text-slate-600 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer shadow-sm">
            <option value="">Choose a batch</option>
            {batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
          </select>
          <button onClick={startCreate} disabled={!batches.length} className="w-full sm:w-auto flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-sm font-bold transition-all shadow-md">
            <Plus size={18} strokeWidth={2.5}/> Create Exam
          </button>
        </div>
      </div>

      {error && <div role="alert" className="p-4 bg-red-50 text-red-700 font-bold text-sm rounded-2xl shadow-sm flex items-center gap-2 border border-red-100"><AlertCircle size={20}/>{error}</div>}

      <div className="grid gap-6 sm:gap-8 lg:grid-cols-[340px_1fr] xl:grid-cols-[380px_1fr] items-start">
        
        {/* Left Column: Exam List */}
        <div className="flex flex-col gap-4">
          {loading ? (
             <div className="space-y-4">{[1, 2, 3].map(n => <Skeleton key={n} className="h-32 w-full rounded-[2rem]" />)}</div>
          ) : !batchId ? (
             <div className="py-12 bg-white rounded-[2rem] border border-slate-100 shadow-sm flex flex-col items-center text-center px-4">
               <div className="h-16 w-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 mb-3"><Users size={24}/></div>
               <p className="text-sm font-bold text-slate-700">Choose a batch above</p>
             </div>
          ) : exams.length === 0 ? (
             <div className="py-12 bg-white rounded-[2rem] border border-slate-100 shadow-sm flex flex-col items-center text-center px-4">
               <p className="text-sm font-bold text-slate-500 mb-4">No exams found for this batch.</p>
               <button onClick={startCreate} className="flex items-center gap-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-bold text-sm transition-colors"><Plus size={16}/> Create First Exam</button>
             </div>
          ) : (
             <div className="space-y-3">
               {exams.map(exam => {
                 const isSelected = selectedExam?.id === exam.id;
                 return (
                   <article 
                     key={exam.id} 
                     onClick={() => setSelectedExam(exam)}
                     className={`cursor-pointer rounded-[2rem] p-5 sm:p-6 transition-all duration-300 border ${isSelected ? 'bg-blue-50/50 border-blue-300 shadow-md ring-2 ring-blue-500/20' : 'bg-white border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:border-blue-200 hover:shadow-lg transform hover:-translate-y-0.5'}`}
                   >
                     <div className="flex justify-between items-start gap-4 mb-3">
                       <h3 className={`text-lg font-black leading-tight ${isSelected ? 'text-blue-900' : 'text-slate-900'}`}>{exam.title}</h3>
                       <button onClick={(e) => { e.stopPropagation(); startEdit(exam); }} className="h-8 w-8 shrink-0 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"><Pencil size={14}/></button>
                     </div>
                     <p className="text-xs font-bold text-slate-500 mb-4">{formatDhakaDate(exam.exam_date)} <span className="mx-1 font-black">·</span> {exam.total_marks} Marks</p>
                     
                     <div className="flex items-center gap-2">
                       <span className={`inline-flex px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${exam.published ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                         {exam.published ? "Published" : "Draft"}
                       </span>
                       <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-[9px] font-black uppercase tracking-widest">
                         {exam.exam_type}
                       </span>
                     </div>
                   </article>
                 )
               })}
             </div>
          )}
        </div>

        {/* Right Column: Marks Editor */}
        <div className="bg-white rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 overflow-hidden flex flex-col min-h-[500px] relative">
          
          {!selectedExam ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="h-20 w-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mb-4"><FileSpreadsheet size={32} strokeWidth={1.5}/></div>
              <h2 className="text-xl font-black text-slate-900">Select an exam</h2>
              <p className="text-sm font-bold text-slate-400 mt-2">Choose an exam from the list to enter marks and publish results.</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <header className="p-6 sm:p-8 border-b border-slate-100 bg-slate-50/50">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">{selectedExam.title}</h2>
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mt-1">{selectedExam.total_marks} Total Marks</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={exportCsv} className="h-10 px-4 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:bg-slate-50 text-xs font-black uppercase tracking-widest flex items-center gap-2 transition-colors shadow-sm">
                      <Download size={16} strokeWidth={2.5}/> CSV
                    </button>
                    <button onClick={() => setPublishTarget(selectedExam)} className={`h-10 px-4 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 transition-colors shadow-sm ${selectedExam.published ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100'}`}>
                      <Trophy size={16} strokeWidth={2.5}/> {selectedExam.published ? "Unpublish" : "Publish"}
                    </button>
                  </div>
                </div>
                
                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm text-center">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Entered</p>
                    <p className="text-xl font-black text-slate-800 mt-0.5">{enteredCount}</p>
                  </div>
                  <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm text-center">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Missing</p>
                    <p className="text-xl font-black text-amber-600 mt-0.5">{missingCount}</p>
                  </div>
                  <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm text-center">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Average</p>
                    <p className="text-xl font-black text-blue-600 mt-0.5">{average === null ? "—" : average.toFixed(1)}</p>
                  </div>
                </div>

                {/* Filter / Search within Exam */}
                <div className="mt-6 relative">
                  <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"/>
                  <input type="text" placeholder="Find student by name or phone..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold shadow-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
              </header>

              {/* Roster List Editor */}
              <div className="flex-1 overflow-y-auto bg-white pb-24">
                {marksLoading ? (
                  <div className="p-6 space-y-4">{[1,2,3,4].map(n => <Skeleton key={n} className="h-16 w-full rounded-2xl"/>)}</div>
                ) : filteredMarks.length === 0 ? (
                  <div className="py-20 flex flex-col items-center justify-center text-center">
                    <p className="text-sm font-bold text-slate-400">No students found.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {filteredMarks.map(row => {
                      const rank = rankByStudent.get(row.student_id);
                      return (
                        <div key={row.student_id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 hover:bg-slate-50/50 transition-colors">
                          <div className="flex-1 min-w-0 flex items-center gap-3">
                            <div className="h-10 w-10 shrink-0 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-black">
                              {row.full_name.substring(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 truncate">{row.full_name}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <p className="text-[11px] font-bold text-slate-400">{row.phone}</p>
                                {rank && <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md"><Medal size={10}/> Rank {rank}</span>}
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-4 sm:justify-end shrink-0">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <Checkbox checked={row.is_absent} onChange={e => updateMark(row.student_id, { is_absent: e.target.checked })} />
                              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Absent</span>
                            </label>
                            
                            <input 
                              type="number" 
                              min="0" 
                              step="any" 
                              disabled={row.is_absent} 
                              value={row.marks} 
                              onChange={e => updateMark(row.student_id, { marks: e.target.value })} 
                              placeholder="Marks"
                              className="h-12 w-24 text-center rounded-xl bg-slate-50 border border-slate-200 text-lg font-black text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 disabled:opacity-50 transition-all outline-none"
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Floating Sticky Save Bar */}
              <div className="absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl border-t border-slate-100 p-4 sm:p-5 flex justify-between items-center z-10 shadow-[0_-8px_30px_rgb(0,0,0,0.04)]">
                <span className="text-xs font-bold text-slate-500 hidden sm:block">Remember to save after entering marks.</span>
                <button onClick={saveMarks} disabled={marksLoading || savingMarks} className="w-full sm:w-auto flex items-center justify-center gap-2 h-12 px-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black uppercase tracking-widest transition-all shadow-md shadow-blue-600/20 disabled:opacity-50 disabled:shadow-none">
                  <Save size={18} strokeWidth={2.5}/> {savingMarks ? "Saving..." : "Save Marks"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Exam Form Modal */}
      <Modal open={examModal} onOpenChange={setExamModal} title={editingExam ? "Edit Exam Settings" : "Create New Exam"} description="Configure the batch, date, and marks." footer={<><Button variant="secondary" onClick={() => setExamModal(false)} disabled={savingExam} className="rounded-xl h-12 px-6">Cancel</Button><Button type="submit" form="exam-form" loading={savingExam} className="bg-slate-900 rounded-xl h-12 px-6">{savingExam ? "Saving…" : "Save Exam"}</Button></>}>
        <form id="exam-form" onSubmit={saveExam} className="space-y-4">
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
            <Select label="Batch" required value={examForm.batch_id} onChange={e => setExamForm(c => ({ ...c, batch_id: e.target.value }))} className="bg-white"><option value="">Choose a batch</option>{batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
            <Input label="Exam Title" required value={examForm.title} onChange={e => setExamForm(c => ({ ...c, title: e.target.value }))} className="bg-white"/>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Date" required type="date" value={examForm.exam_date} onChange={e => setExamForm(c => ({ ...c, exam_date: e.target.value }))} className="bg-white"/>
              <Input label="Total Marks" required type="number" min="0.01" step="any" value={examForm.total_marks} onChange={e => setExamForm(c => ({ ...c, total_marks: e.target.value }))} className="bg-white"/>
            </div>
          </div>
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
            <Select label="Exam Type" value={examForm.exam_type} onChange={e => setExamForm(c => ({ ...c, exam_type: e.target.value as Exam["exam_type"] }))} className="bg-white">
              <option value="mcq">Multiple Choice (MCQ)</option>
              <option value="written">Written</option>
              <option value="practical">Practical</option>
              <option value="mixed">Mixed</option>
            </Select>
            <Select label="Specific Topic (Optional)" value={examForm.topic_id} onChange={e => setExamForm(c => ({ ...c, topic_id: e.target.value }))} className="bg-white">
              <option value="">Covers multiple topics / General</option>
              {topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </div>
        </form>
      </Modal>

      {/* Publish Confirmation Dialog */}
      <ConfirmDialog open={!!publishTarget} onOpenChange={open => { if (!open) setPublishTarget(null); }} title={publishTarget?.published ? "Unpublish Results?" : "Publish Results?"} description={publishTarget?.published ? "Students and guardians will no longer be able to see these scores in their portal." : "Scores and ranks will become visible to students and guardians immediately."} footer={<><Button variant="secondary" onClick={() => setPublishTarget(null)} className="rounded-xl h-12 px-6">Cancel</Button><Button loading={publishSaving} onClick={() => void publish()} className={`rounded-xl h-12 px-6 ${publishTarget?.published ? 'bg-slate-900' : 'bg-emerald-600 hover:bg-emerald-700'}`}>{publishTarget?.published ? "Unpublish" : "Publish to Students"}</Button></>}>{null}</ConfirmDialog>

    </main>
  );
}