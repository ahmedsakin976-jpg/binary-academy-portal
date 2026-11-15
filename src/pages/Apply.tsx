import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Check, MessageCircle, Phone } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select, Skeleton, Textarea } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type CourseInterest = "online_pro" | "offline_hybrid" | "offline_flex" | "not_sure";
type BranchInterest = "muktarpara" | "satpai" | "online";
type Course = { id: string; name: string; fee: number; is_flex: boolean; suggested_installment: number | null };
type InquiryForm = { full_name: string; phone: string; course_interest: CourseInterest; branch_interest: BranchInterest; message: string; company: string };
const initialForm: InquiryForm = { full_name: "", phone: "", course_interest: "not_sure", branch_interest: "muktarpara", message: "", company: "" };
const courseOptions: { value: CourseInterest; label: string }[] = [{ value: "online_pro", label: "Online Pro" }, { value: "offline_hybrid", label: "Offline Hybrid" }, { value: "offline_flex", label: "Offline Flex" }, { value: "not_sure", label: "Not sure yet" }];
const branchOptions: { value: BranchInterest; label: string }[] = [{ value: "muktarpara", label: "Muktarpara" }, { value: "satpai", label: "Satpai" }, { value: "online", label: "Online" }];
const phonePattern = /^01[3-9][0-9]{8}$/;

export default function Apply() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [courseError, setCourseError] = useState("");
  const [form, setForm] = useState<InquiryForm>(initialForm);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.from("courses").select("id, name, fee, is_flex, suggested_installment").order("name").then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setCourseError("Could not load courses right now.");
      else setCourses((data ?? []) as Course[]);
      setCoursesLoading(false);
    });
    return () => { active = false; };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (form.company.trim()) { setSuccess(true); return; }
    const name = form.full_name.trim(); const phone = form.phone.trim();
    if (!name) { setError("Please enter your name."); return; }
    if (!phonePattern.test(phone)) { setError("Enter a valid 11-digit Bangladeshi phone number starting with 013 to 019."); return; }
    if (form.message.length > 500) { setError("Message must be 500 characters or fewer."); return; }
    setSending(true);
    const { error: insertError } = await supabase.from("inquiries").insert({ full_name: name, phone, course_interest: form.course_interest, branch_interest: form.branch_interest, message: form.message.trim() || null });
    if (insertError?.code === "23505") { setError("We already have your request. We will call you soon."); setSending(false); return; }
    if (insertError) { setError("Could not send your request. Please try again."); setSending(false); return; }
    setSuccess(true); setSending(false);
  };

  const login = <Link to="/login" className="text-[14px] font-medium text-[var(--accent-700)] underline">Student login</Link>;
  return <>
    <header className="border-b border-[var(--border)] bg-[var(--surface)]"><div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 md:px-6"><Link to="/apply" aria-label="Binary Academy home" className="flex items-center gap-2 text-[18px] font-semibold"><BrandLogo className="h-10 w-10 rounded-lg bg-white p-0.5"/><span>Binary Academy</span></Link>{login}</div></header>
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-7 md:px-6 md:py-10">
      <section className="space-y-3"><PageHeader title="HSC ICT coaching, Netrokona" subtitle="এইচএসসি আইসিটি কোচিং"/><p className="max-w-2xl text-[16px] text-[var(--text-secondary)]">Concept-first, storytelling-based coaching in Bangla medium.</p><div className="flex flex-wrap gap-3"><a href="tel:+8801580611996" className="ds-button ds-button-secondary"><Phone size={18}/>Call Binary Academy</a><a href="https://wa.me/8801580611996" target="_blank" rel="noopener noreferrer" className="ds-button ds-button-primary"><MessageCircle size={18}/>WhatsApp</a></div></section>
      <section className="space-y-4"><h2 className="text-[20px] font-semibold">Courses</h2>{coursesLoading ? <div className="grid gap-4 md:grid-cols-3">{[0,1,2].map(item => <Skeleton key={item} className="h-32"/>)}</div> : courseError ? <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{courseError}</p> : courses.length === 0 ? <EmptyState title="No active courses to show"/> : <div className="grid gap-4 md:grid-cols-3">{courses.map(course => <Card key={course.id} title={course.name} className="space-y-2"><p className="text-[24px] font-semibold tabular-nums">৳{Number(course.fee).toLocaleString("en-US")}</p>{course.is_flex && <p className="text-[14px] text-[var(--text-secondary)]">or ৳{Number(course.suggested_installment ?? 1000).toLocaleString("en-US")} per month</p>}</Card>)}</div>}</section>
      <section className="space-y-4"><h2 className="text-[20px] font-semibold">Branches</h2><div className="grid gap-4 sm:grid-cols-2"><Card><p className="font-semibold">Muktarpara, Netrokona</p></Card><Card><p className="font-semibold">Satpai (beside Government College), Netrokona</p></Card></div></section>
      <Card title="Request a call back" className="mx-auto w-full max-w-2xl">
        {success ? <div role="status" className="space-y-4 py-2"><Badge tone="success"><span className="inline-flex items-center gap-2"><Check size={16}/>Request received</span></Badge><p className="text-[16px] text-[var(--text-secondary)]">Thank you for your interest. We will call you soon.</p><div className="flex flex-wrap items-center gap-4"><a href="tel:+8801580611996" className="ds-button ds-button-primary"><Phone size={18}/>Call us</a>{login}</div></div> : <form onSubmit={submit} className="space-y-4" noValidate>
          <Input label="Full name" required maxLength={120} value={form.full_name} onChange={event => setForm(current => ({ ...current, full_name: event.target.value }))} autoComplete="name"/>
          <Input label="Phone number" required inputMode="numeric" maxLength={11} value={form.phone} onChange={event => setForm(current => ({ ...current, phone: event.target.value.replace(/\D/g, "").slice(0, 11) }))} placeholder="01XXXXXXXXX" autoComplete="tel-national" helper="Use an 11-digit number starting with 013–019."/>
          <Select label="Interested course" value={form.course_interest} onChange={event => setForm(current => ({ ...current, course_interest: event.target.value as CourseInterest }))}>{courseOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</Select>
          <Select label="Preferred branch" value={form.branch_interest} onChange={event => setForm(current => ({ ...current, branch_interest: event.target.value as BranchInterest }))}>{branchOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</Select>
          <Textarea label="Message (optional)" rows={4} maxLength={500} value={form.message} onChange={event => setForm(current => ({ ...current, message: event.target.value }))} helper={`${form.message.length}/500 characters`}/>
          <div aria-hidden="true" className="hidden"><label>Company<input tabIndex={-1} autoComplete="off" value={form.company} onChange={event => setForm(current => ({ ...current, company: event.target.value }))}/></label></div>
          {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
          <Button type="submit" loading={sending} className="w-full">{sending ? "Sending…" : "Request a call"}</Button>
        </form>}
      </Card>
      <footer className="flex justify-center pb-6">{login}</footer>
    </div>
  </>;
}
