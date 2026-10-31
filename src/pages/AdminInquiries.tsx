import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, ExternalLink, Phone, UserPlus } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import { Badge, Button, Card, EmptyState, Modal, PageHeader, ResponsiveList, Select, Skeleton, Tabs } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Status = "new" | "contacted" | "admitted" | "closed";
type CourseInterest = "online_pro" | "offline_hybrid" | "offline_flex" | "not_sure";
type BranchInterest = "muktarpara" | "satpai" | "online";
type Inquiry = { id: string; full_name: string; phone: string; course_interest: CourseInterest; branch_interest: BranchInterest; message: string | null; status: Status; created_at: string };
const statuses: { value: Status; label: string }[] = [{ value: "new", label: "New" }, { value: "contacted", label: "Contacted" }, { value: "admitted", label: "Admitted" }, { value: "closed", label: "Closed" }];
const courses: Record<CourseInterest, string> = { online_pro: "Online Pro", offline_hybrid: "Offline Hybrid", offline_flex: "Offline Flex", not_sure: "Not sure" };
const branches: Record<BranchInterest, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const statusTone = (status: Status) => status === "new" ? "info" : status === "contacted" ? "warning" : status === "admitted" ? "success" : "neutral";

export default function AdminInquiries() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [status, setStatus] = useState<Status>("new");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Inquiry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: loadError } = await supabase.from("inquiries").select("id, full_name, phone, course_interest, branch_interest, message, status, created_at").order("created_at", { ascending: false });
    if (loadError) setError(loadError.message);
    else setRows((data ?? []) as Inquiry[]);
    setLoading(false);
  }, []);
  useEffect(() => { if (profile?.role === "admin") void load(); }, [profile?.role, load]);
  const visible = useMemo(() => rows.filter(row => row.status === status), [rows, status]);

  if (authLoading) return <main className="min-h-screen p-4 md:p-8"><Skeleton className="mx-auto h-64 max-w-5xl"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const updateStatus = async (inquiry: Inquiry, nextStatus: Status) => {
    setUpdatingId(inquiry.id);
    setError("");
    const { error: updateError } = await supabase.from("inquiries").update({ status: nextStatus }).eq("id", inquiry.id);
    if (updateError) setError(updateError.message);
    else {
      setRows(current => current.map(row => row.id === inquiry.id ? { ...row, status: nextStatus } : row));
      window.dispatchEvent(new Event("inquiries:changed"));
    }
    setUpdatingId("");
  };
  const deleteInquiry = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    const { error: deleteError } = await supabase.from("inquiries").delete().eq("id", deleteTarget.id);
    if (deleteError) setError(deleteError.message);
    else {
      setRows(current => current.filter(row => row.id !== deleteTarget.id));
      window.dispatchEvent(new Event("inquiries:changed"));
    }
    setDeleting(false);
    setDeleteTarget(null);
  };
  const admit = (inquiry: Inquiry) => navigate(`/admin/students?admitInquiry=${encodeURIComponent(inquiry.id)}`);
  const listed = visible.map(inquiry => ({ ...inquiry, statusBadge: <Badge tone={statusTone(inquiry.status)}>{inquiry.status}</Badge> }));

  return <main className="min-h-screen bg-[var(--page-background)] pb-[calc(80px+env(safe-area-inset-bottom))] text-[var(--text-primary)] md:pb-8">
    <AdminNavigation/>
    <div className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
      <PageHeader title="Inquiries"/>
      {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={20}/><span className="break-words">{error}</span><Button variant="ghost" onClick={() => void load()}>Retry</Button></p>}
      <Tabs value={status} onChange={value => setStatus(value as Status)} items={statuses.map(item => ({ value: item.value, label: `${item.label} (${rows.filter(row => row.status === item.value).length})` }))}/>
      {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-36 w-full"/>)}</div> : visible.length === 0 ? <EmptyState title={`No ${status} inquiries`} help="New public application requests will appear here."/> : <Card>
        <ResponsiveList
          rows={listed}
          rowKey={row => row.id}
          primary="full_name"
          status="statusBadge"
          columns={[
            { key: "full_name", label: "Name" },
            { key: "phone", label: "Phone" },
            { key: "course_interest", label: "Course", render: row => courses[row.course_interest] },
            { key: "branch_interest", label: "Branch", render: row => branches[row.branch_interest] },
            { key: "message", label: "Message", render: row => row.message ? <span className="whitespace-pre-wrap">{row.message}</span> : "—" },
            { key: "created_at", label: "Received", render: row => formatDhakaTimestamp(row.created_at) },
            { key: "statusBadge", label: "Status" },
          ]}
          actions={inquiry => <div className="grid gap-2">
            <a href={`tel:+88${inquiry.phone}`} className="ds-button ds-button-secondary"><Phone size={18}/>Call</a>
            <a href={`https://wa.me/88${inquiry.phone}?text=${encodeURIComponent("Hello " + inquiry.full_name + ", Binary Academy is following up on your inquiry.")}`} target="_blank" rel="noopener noreferrer" className="ds-button ds-button-secondary"><ExternalLink size={18}/>WhatsApp</a>
            <Select aria-label={`Status for ${inquiry.full_name}`} value={inquiry.status} disabled={updatingId === inquiry.id} onChange={event => void updateStatus(inquiry, event.target.value as Status)}>{statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</Select>
            {inquiry.status !== "admitted" && <Button onClick={() => admit(inquiry)}><UserPlus size={18}/>Admit</Button>}
            <Button variant="danger" onClick={() => setDeleteTarget(inquiry)}>Delete</Button>
          </div>}
        />
      </Card>}
    </div>
    <Modal open={!!deleteTarget} onOpenChange={open => { if (!open && !deleting) setDeleteTarget(null); }} title="Delete inquiry?" description={`Delete the inquiry from ${deleteTarget?.full_name ?? "this person"}? This cannot be undone.`} footer={<><Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancel</Button><Button variant="danger" loading={deleting} onClick={() => void deleteInquiry()}>Delete inquiry</Button></>}>{null}</Modal>
  </main>;
}
