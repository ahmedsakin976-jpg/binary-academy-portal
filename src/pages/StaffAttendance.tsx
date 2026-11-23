import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AlertCircle, Check, Save, Users } from "lucide-react";
import type { MouseEvent } from "react";
import { useAuth } from "@/auth/AuthContext";
import { NavigationGuardContext } from "@/components/NavigationGuardContext";
import { Skeleton } from "@/components/design-system";
import { BinaryLoader } from "@/components/LoadingStates";
import { formatDhakaDate, monthStart, todayInDhaka } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";
import { BatchClassDetail } from "@/components/batches/BatchClassDetail";
import { formatBatchDate, useBatchClassSummary } from "@/hooks/useBatchClassSummary";

type Role = "admin" | "teacher";
type Branch = "muktarpara" | "satpai" | "online";
type AttendanceStatus = "present" | "absent" | "late" | "excused";
type Batch = { id: string; name: string; branch: Branch; class_time: string | null; is_active: boolean };
type RosterStudent = { batch_id: string; student_id: string; full_name: string; phone: string; guardian_phone?: string | null };
type AttendanceRecord = { student_id: string; status: AttendanceStatus; attendance_date: string };
type ReportStudent = RosterStudent & { present: number; late: number; absent: number; excused: number; total_days: number; attendancePct: number };
const statuses: { value: AttendanceStatus; label: string; selected: string }[] = [
  { value: "present", label: "Present", selected: "border-emerald-600 bg-emerald-600 text-white" },
  { value: "absent", label: "Absent", selected: "border-red-600 bg-red-600 text-white" },
  { value: "late", label: "Late", selected: "border-amber-500 bg-amber-500 text-white" },
  { value: "excused", label: "Excused", selected: "border-blue-600 bg-blue-600 text-white" },
];
const branchNames: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };

export default function StaffAttendance() {
  const { user, profile, loading: authLoading } = useAuth();
  const registerNavigationGuard = useContext(NavigationGuardContext);
  const location = useLocation();
  const role = profile?.role as Role | undefined;
  const reportMode = location.pathname.endsWith("/report");
  const classSummary = useBatchClassSummary();
  const [classDetailOpen, setClassDetailOpen] = useState(false);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [batchLoading, setBatchLoading] = useState(true);
  const [batchError, setBatchError] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(todayInDhaka());
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [savedMarks, setSavedMarks] = useState<Record<string, AttendanceStatus>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [reportStart, setReportStart] = useState(monthStart(todayInDhaka()));
  const [reportEnd, setReportEnd] = useState(todayInDhaka());
  const [absentDate, setAbsentDate] = useState(todayInDhaka());
  const [reportRows, setReportRows] = useState<ReportStudent[]>([]);
  const [absentRows, setAbsentRows] = useState<RosterStudent[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportLoaded, setReportLoaded] = useState(false);
  const [attendanceReload, setAttendanceReload] = useState(0);
  const [reportReload, setReportReload] = useState(0);
  const [batchReload, setBatchReload] = useState(0);

  const dirty = !reportMode && roster.some(student => marks[student.student_id] !== savedMarks[student.student_id]);
  const askBeforeLeave = useCallback(() => !dirty || window.confirm("You have unsaved attendance changes. Leave without saving?"), [dirty]);
  useEffect(() => { registerNavigationGuard(askBeforeLeave); return () => registerNavigationGuard(null); }, [askBeforeLeave, registerNavigationGuard]);

  useEffect(() => {
    if (role !== "admin" && role !== "teacher") return;
    let active = true;
    supabase.from("batches").select("id, name, branch, class_time, is_active").order("name").then(({ data, error }) => {
      if (!active) return;
      if (error) setBatchError("Could not load batches. Please try again.");
      else {
        const rows = (data ?? []) as Batch[];
        setBatches(rows);
        if (!reportMode) setSelectedBatch(rows.find(row => row.is_active)?.id ?? "");
      }
      setBatchLoading(false);
    });
    return () => { active = false; };
  }, [role, reportMode, batchReload]);

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (reportMode || !selectedBatch || !attendanceDate) { setRoster([]); setMarks({}); setSavedMarks({}); return; }
    let active = true;
    const loadAttendance = async () => {
      setLoading(true); setLoadError(""); setSaveMessage(""); setSaveError("");
      const [rosterResult, attendanceResult] = await Promise.all([
        supabase.from("batch_roster").select("batch_id, student_id, full_name, phone").eq("batch_id", selectedBatch).order("full_name"),
        supabase.from("attendance").select("student_id, status, attendance_date").eq("batch_id", selectedBatch).eq("attendance_date", attendanceDate),
      ]);
      if (!active) return;
      if (rosterResult.error || attendanceResult.error) {
        setLoadError(rosterResult.error?.message ?? attendanceResult.error?.message ?? "Could not load attendance.");
        setLoading(false); return;
      }
      const rosterRows = (rosterResult.data ?? []) as RosterStudent[];
      const markRows = Object.fromEntries(((attendanceResult.data ?? []) as AttendanceRecord[]).map(row => [row.student_id, row.status]));
      setRoster(rosterRows); setMarks(markRows); setSavedMarks(markRows); setLoading(false);
    };
    void loadAttendance();
    return () => { active = false; };
  }, [reportMode, selectedBatch, attendanceDate, attendanceReload]);

  useEffect(() => {
    if (!reportMode || !selectedBatch || !reportStart || !reportEnd || reportStart > reportEnd || absentDate > todayInDhaka()) { setReportRows([]); setAbsentRows([]); setReportLoaded(false); return; }
    let active = true;
    const loadReport = async () => {
      setReportLoading(true); setReportError("");
      const [rosterResult, recordsResult, absentResult] = await Promise.all([
        supabase.from("batch_roster").select("batch_id, student_id, full_name, phone").eq("batch_id", selectedBatch).order("full_name"),
        supabase.from("attendance").select("student_id, status, attendance_date").eq("batch_id", selectedBatch).gte("attendance_date", reportStart).lte("attendance_date", reportEnd),
        supabase.from("attendance").select("student_id, status").eq("batch_id", selectedBatch).eq("attendance_date", absentDate).eq("status", "absent"),
      ]);
      if (!active) return;
      if (rosterResult.error || recordsResult.error || absentResult.error) {
        setReportError(rosterResult.error?.message ?? recordsResult.error?.message ?? absentResult.error?.message ?? "Could not load the attendance report.");
        setReportLoading(false); setReportLoaded(false); return;
      }
      const rosterRows = (rosterResult.data ?? []) as RosterStudent[];
      const records = (recordsResult.data ?? []) as AttendanceRecord[];
      const absentIds = new Set((absentResult.data ?? []).map(row => row.student_id));
      let guardians: { id: string; guardian_phone: string | null }[] = [];
      const guardianResult = rosterRows.length ? await supabase.from("students").select("id, guardian_phone").in("id", rosterRows.map(row => row.student_id)) : { data: [], error: null };
      if (!active) return;
      if (guardianResult.error) { setReportError(guardianResult.error.message); setReportLoading(false); setReportLoaded(false); return; }
      guardians = guardianResult.data ?? [];
      const summaries = rosterRows.map(student => {
        const attendanceRows = records.filter(record => record.student_id === student.student_id);
        const counts = { present: 0, late: 0, absent: 0, excused: 0 };
        for (const record of attendanceRows) counts[record.status]++;
        const totalDays = counts.present + counts.late + counts.absent + counts.excused;
        const denominator = totalDays - counts.excused;
        const attendancePct = denominator ? (counts.present + counts.late) / denominator * 100 : 0;
        return { ...student, guardian_phone: guardians.find(row => row.id === student.student_id)?.guardian_phone ?? null, ...counts, total_days: totalDays, attendancePct };
      }).sort((a,b) => a.attendancePct - b.attendancePct);
      const absent = rosterRows.filter(row => absentIds.has(row.student_id)).map(row => ({ ...row, guardian_phone: guardians.find(person => person.id === row.student_id)?.guardian_phone ?? null }));
      setReportRows(summaries); setAbsentRows(absent); setReportLoaded(true); setReportLoading(false);
    };
    void loadReport();
    return () => { active = false; };
  }, [reportMode, selectedBatch, reportStart, reportEnd, absentDate, reportReload]);

  const counts = useMemo(() => {
    const result = { present: 0, absent: 0, late: 0, excused: 0, unmarked: 0 };
    for (const student of roster) { const status = marks[student.student_id]; if (status) result[status]++; else result.unmarked++; }
    return result;
  }, [roster, marks]);

  if (authLoading) return <BinaryLoader/>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin" && profile.role !== "teacher") return <Navigate to={`/${profile.role}`} replace/>;

  const staffRole: Role = profile.role;
  const activeBatches = batches.filter(batch => batch.is_active);
  const selectedBatchInfo = batches.find(batch => batch.id === selectedBatch);
  const changeBatch = (value: string) => { if (dirty && !askBeforeLeave()) return; setSelectedBatch(value); setRoster([]); setMarks({}); setSavedMarks({}); setSaveMessage(""); };
  const changeAttendanceDate = (value: string) => { if (dirty && !askBeforeLeave()) return; setAttendanceDate(value); setRoster([]); setMarks({}); setSavedMarks({}); setSaveMessage(""); };
  const setStudentMark = (studentId: string, value: AttendanceStatus) => setMarks(current => ({ ...current, [studentId]: current[studentId] === value ? current[studentId] : value }));
  const markAllPresent = () => setMarks(Object.fromEntries(roster.map(student => [student.student_id, "present"])) as Record<string, AttendanceStatus>);

  const saveAttendance = async () => {
    if (!selectedBatch || !roster.length) return;
    const markedRows = roster.filter(student => marks[student.student_id]).map(student => ({ batch_id: selectedBatch, student_id: student.student_id, attendance_date: attendanceDate, status: marks[student.student_id] }));
    if (!markedRows.length) return;
    setSaving(true); setSaveError(""); setSaveMessage("");
    const { error } = await supabase.from("attendance").upsert(markedRows, { onConflict: "batch_id,student_id,attendance_date" });
    if (error) setSaveError(error.message);
    else { setSavedMarks({ ...marks }); setSaveMessage("Attendance saved successfully."); await classSummary.retry(); }
    setSaving(false);
  };

  const exportReport = () => {
    const csvRows = [["Student", "Phone", "Present", "Late", "Absent", "Excused", "Attendance %"], ...reportRows.map(row => [row.full_name, row.phone, row.present, row.late, row.absent, row.excused, row.attendancePct.toFixed(1)])];
    const csv = csvRows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `attendance-${selectedBatch}-${reportStart}-${reportEnd}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };

  return <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8 lg:px-10">
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">{staffRole === "admin" ? "Admin" : "Teacher"}</p><h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-bold sm:text-3xl">Attendance <span className="text-sm font-medium text-slate-400">উপস্থিতি</span></h1></div><div className="flex gap-2"><Link to={staffRole === "admin" ? "/admin/attendance" : "/teacher/attendance"} onClick={(event: MouseEvent<HTMLAnchorElement>) => { if (!askBeforeLeave()) event.preventDefault(); }} className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold ${!reportMode ? "bg-blue-600 text-white" : "border bg-white text-slate-600"}`}>Mark</Link><Link to={staffRole === "admin" ? "/admin/attendance/report" : "/teacher/attendance/report"} onClick={(event: MouseEvent<HTMLAnchorElement>) => { if (!askBeforeLeave()) event.preventDefault(); }} className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold ${reportMode ? "bg-blue-600 text-white" : "border bg-white text-slate-600"}`}>Report</Link></div></header>
    {batchError && <Alert error={batchError} retry={() => { setBatchLoading(true); setBatchError(""); setBatchReload(value => value + 1); }}/>}
    {reportMode ? <section className="space-y-4">
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-4"><div><Label>Batch</Label><select value={selectedBatch} onChange={e => setSelectedBatch(e.target.value)} className="form-input"><option value="">Select batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name} · {branchNames[batch.branch]}</option>)}</select></div><div><Label>From date</Label><input type="date" max={todayInDhaka()} value={reportStart} onChange={e => setReportStart(e.target.value)} className="form-input"/></div><div><Label>To date</Label><input type="date" max={todayInDhaka()} value={reportEnd} onChange={e => setReportEnd(e.target.value)} className="form-input"/></div><div><Label>Absent on</Label><input type="date" max={todayInDhaka()} value={absentDate} onChange={e => setAbsentDate(e.target.value)} className="form-input"/></div></div>
      {reportStart > reportEnd && <Alert error="Start date must be on or before end date."/>}
      {reportLoaded && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 px-4 py-3"><span className="text-sm font-semibold text-blue-900">{reportRows.length} students · Sorted by lowest attendance</span><button onClick={exportReport} disabled={!reportRows.length} className="min-h-11 rounded-lg border border-blue-200 bg-white px-3 text-sm font-bold text-blue-700 disabled:opacity-50">Export CSV</button></div>}
      {reportError && <Alert error={reportError} retry={() => setReportReload(value => value + 1)}/>}
      {reportLoading ? <LoadingCards/> : !selectedBatch ? <Empty title="Select a batch to build an attendance report."/> : reportLoaded && reportRows.length === 0 ? <Empty title="No students or attendance records for this batch."/> : reportLoaded && <div className="grid gap-4 xl:grid-cols-[1.3fr_.7fr]"><section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 sm:p-5"><h2 className="mb-3 text-lg font-bold">Attendance by student</h2><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[680px] text-left"><thead><tr className="border-y text-xs uppercase tracking-wide text-slate-500"><th className="px-3 py-3">Student</th><th className="px-3 py-3">Present</th><th className="px-3 py-3">Late</th><th className="px-3 py-3">Absent</th><th className="px-3 py-3">Excused</th><th className="px-3 py-3">Attendance</th></tr></thead><tbody className="divide-y">{reportRows.map(row => <tr key={row.student_id}><td className="px-3 py-3 font-semibold">{row.full_name}</td><td className="px-3 py-3">{row.present}</td><td className="px-3 py-3">{row.late}</td><td className="px-3 py-3">{row.absent}</td><td className="px-3 py-3">{row.excused}</td><td className={`px-3 py-3 font-bold ${row.attendancePct < 75 ? "text-red-700" : "text-slate-800"}`}>{row.attendancePct.toFixed(1)}%</td></tr>)}</tbody></table></div><div className="space-y-2 md:hidden">{reportRows.map(row => <article key={row.student_id} className="rounded-xl border border-slate-200 p-3"><div className="flex items-start justify-between gap-2"><p className="break-words font-bold">{row.full_name}</p><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${row.attendancePct < 75 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{row.attendancePct.toFixed(1)}%</span></div><div className="mt-3 grid grid-cols-4 gap-1 text-center text-xs"><Count label="Present" count={row.present}/><Count label="Late" count={row.late}/><Count label="Absent" count={row.absent}/><Count label="Excused" count={row.excused}/></div></article>)}</div></section><section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><h2 className="text-lg font-bold">Absent on {formatDhakaDate(absentDate)}</h2><p className="mt-1 text-sm text-slate-500">{absentRows.length} students</p>{absentRows.length === 0 ? <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">No absences recorded for this date.</p> : <div className="mt-3 space-y-2">{absentRows.map(row => <article key={row.student_id} className="rounded-xl border border-slate-100 p-3"><p className="break-words font-semibold">{row.full_name}</p><p className="mt-1 text-xs text-slate-500">{row.phone}</p><ContactActions student={row} date={absentDate}/></article>)}</div>}</section></div>}
    </section> : <section className="space-y-4">
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(180px,260px)]"><div><Label>Active batch</Label><select value={selectedBatch} onChange={e => changeBatch(e.target.value)} className="form-input"><option value="">Select batch</option>{activeBatches.map(batch => <option key={batch.id} value={batch.id}>{batch.name} · {branchNames[batch.branch]}</option>)}</select></div><div><Label>Attendance date</Label><input type="date" max={todayInDhaka()} value={attendanceDate} onChange={e => changeAttendanceDate(e.target.value)} className="form-input"/></div></div>
      {selectedBatchInfo && <p className="text-sm text-slate-500">{branchNames[selectedBatchInfo.branch]}{selectedBatchInfo.class_time ? ` · ${selectedBatchInfo.class_time}` : ""}</p>}
      {selectedBatch && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"><div>{classSummary.loading ? <Skeleton className="h-5 w-56"/> : classSummary.error ? <span className="text-xs text-[var(--status-danger-text)]">Could not load class count - <button className="font-semibold underline" onClick={() => void classSummary.retry()}>Retry</button></span> : <span className="text-[var(--text-secondary)]">{classSummary.byBatchId[selectedBatch]?.total_classes ?? "—"} classes conducted - {classSummary.byBatchId[selectedBatch]?.classes_in_month ?? "—"} this month - last class {formatBatchDate(classSummary.byBatchId[selectedBatch]?.last_class ?? null)}</span>}</div><button type="button" onClick={() => setClassDetailOpen(true)} className="min-h-10 rounded-lg px-2 font-semibold text-[var(--accent-700)] underline">View details</button></div>}
      {loadError && <Alert error={loadError} retry={() => setAttendanceReload(value => value + 1)}/>} {saveError && <Alert error={saveError}/>}{saveMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{saveMessage}</p>}
      {dirty && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">Unsaved changes. Save attendance before leaving.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{([["Present",counts.present,"emerald"],["Absent",counts.absent,"red"],["Late",counts.late,"amber"],["Excused",counts.excused,"blue"],["Unmarked",counts.unmarked,"slate"]] as const).map(([label,count,color]) => <div key={label} className={`rounded-xl border p-3 text-center ${color === "emerald" ? "border-emerald-100 bg-emerald-50" : color === "red" ? "border-red-100 bg-red-50" : color === "amber" ? "border-amber-100 bg-amber-50" : color === "blue" ? "border-blue-100 bg-blue-50" : "border-slate-200 bg-white"}`}><p className="text-xs font-semibold text-slate-600">{label}</p><p className="mt-1 text-xl font-bold">{count}</p></div>)}</div>
      {selectedBatch && <button onClick={markAllPresent} disabled={loading || !roster.length} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 text-sm font-bold text-emerald-700 disabled:opacity-50"><Check size={17}/>Mark all present</button>}
      {batchLoading || loading ? <LoadingCards/> : batchError ? null : !selectedBatch ? <Empty title="Select an active batch to mark attendance."/> : loadError ? null : roster.length === 0 ? <Empty title="No active students in this batch."/> : <div className="space-y-3">{roster.map(student => <article key={student.student_id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-4"><div className="mb-3 min-w-0 sm:mb-0"><p className="break-words font-bold">{student.full_name}</p><p className="mt-1 break-all text-sm text-slate-500">{student.phone}</p></div><div role="group" aria-label={`Attendance status for ${student.full_name}`} className="grid grid-cols-2 gap-2 sm:flex">{statuses.map(item => <button key={item.value} aria-pressed={marks[student.student_id] === item.value} onClick={() => setStudentMark(student.student_id, item.value)} className={`min-h-11 rounded-xl border px-3 text-sm font-bold transition ${marks[student.student_id] === item.value ? item.selected : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{item.label}</button>)}</div></article>)}</div>}
      {roster.length > 0 && <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:sticky lg:bottom-0 lg:inset-x-auto lg:z-auto lg:mt-5 lg:rounded-2xl lg:border lg:p-4"><div className="mx-auto flex max-w-7xl items-center justify-between gap-3 lg:px-0"><p className="hidden text-sm text-slate-500 sm:block">{dirty ? "Unsaved attendance changes" : "All changes saved"}</p><button onClick={() => void saveAttendance()} disabled={saving || !dirty || loading} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-base font-bold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto sm:w-auto"><Save size={17}/>{saving ? "Saving…" : "Save attendance"}</button></div></div>}
    </section>}
    {classDetailOpen && selectedBatchInfo && <BatchClassDetail open={classDetailOpen} onOpenChange={setClassDetailOpen} batchId={selectedBatchInfo.id} batchName={selectedBatchInfo.name} summary={classSummary.byBatchId[selectedBatchInfo.id]}/>}
  </div>;
}

function Label({ children }: { children: string }) { return <label className="mb-1.5 block text-sm font-semibold text-slate-700">{children}</label>; }
function Alert({ error, retry }: { error: string; retry?: () => void }) { return <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><span className="flex items-center gap-2"><AlertCircle size={17}/>{error}</span>{retry && <button onClick={retry} className="min-h-11 px-2 font-bold underline">Retry</button>}</div>; }
function Empty({ title }: { title: string }) { return <div className="grid min-h-40 place-items-center rounded-2xl border border-dashed border-slate-200 bg-white p-5 text-center text-sm text-slate-500"><span><Users className="mx-auto mb-2 text-slate-400"/>{title}</span></div>; }
function LoadingCards() { return <div className="space-y-3">{[0,1,2].map(index => <div key={index} className="h-20 animate-pulse rounded-2xl bg-slate-200"/>)}</div>; }
function Count({ label, count }: { label: string; count: number }) { return <div className="rounded-lg bg-slate-50 p-2"><p className="text-[10px] text-slate-500">{label}</p><p className="mt-1 font-bold">{count}</p></div>; }
function ContactActions({ student, date }: { student: RosterStudent; date: string }) { const phone = (student.guardian_phone || student.phone).replace(/\D/g, ""); const message = `Assalamu alaikum. ${student.full_name} was absent from Binary Academy class on ${date}.`; return <div className="mt-3 flex gap-2"><a href={`tel:${phone}`} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border text-sm font-bold">Call</a><a href={`https://wa.me/88${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white">WhatsApp</a></div>; }
function csvCell(value: string | number) { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }
