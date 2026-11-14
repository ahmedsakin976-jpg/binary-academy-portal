import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, UserPlus } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, Card, Input, PageHeader, Select, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";

export default function AdminStudentCreate() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [branch, setBranch] = useState<Branch | "">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (authLoading) return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6"><Skeleton className="h-14"/><Skeleton className="h-72"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const createStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fullName = name.trim();
    const studentPhone = phone.trim();
    if (!fullName || !studentPhone || !branch) {
      setError("Enter the student’s name, phone number, and branch.");
      return;
    }

    setSaving(true);
    setError("");
    const { data, error: insertError } = await supabase
      .from("students")
      .insert({ full_name: fullName, phone: studentPhone, branch, status: "active" })
      .select("id")
      .single();

    if (insertError || !data?.id) {
      setError(insertError?.message ?? "Could not create this student.");
      setSaving(false);
      return;
    }
    navigate(`/admin/students/${data.id}`, { replace: true });
  };

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 md:px-6 md:py-8">
    <Link to="/admin/students" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--accent-700)]"><ArrowLeft size={17}/>Student directory</Link>
    <PageHeader title="Add a student" subtitle="Create a student profile, then continue to their details."/>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)] dark:border-red-500/20">{error}</p>}
    <Card>
      <form onSubmit={event => void createStudent(event)} className="space-y-5">
        <Input label="Student name" autoComplete="name" required maxLength={120} value={name} onChange={event => setName(event.target.value)} placeholder="Full name"/>
        <Input label="Phone number" type="tel" autoComplete="tel" required maxLength={30} value={phone} onChange={event => setPhone(event.target.value)} placeholder="Student’s phone number"/>
        <Select label="Branch" required value={branch} onChange={event => setBranch(event.target.value as Branch | "")}>
          <option value="">Select a branch</option>
          <option value="muktarpara">Muktarpara</option>
          <option value="satpai">Satpai</option>
          <option value="online">Online</option>
        </Select>
        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" disabled={saving} onClick={() => navigate("/admin/students")}>Cancel</Button>
          <Button type="submit" disabled={saving} loading={saving}><UserPlus size={17}/>Add student</Button>
        </div>
      </form>
    </Card>
  </main>;
}
