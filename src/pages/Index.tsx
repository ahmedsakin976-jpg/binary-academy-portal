import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Eye, EyeOff, LockKeyhole, Phone } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, Card, Input } from "@/components/design-system";

export default function Index() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const message = await signIn(phone, password);
    if (message) {
      setError(message);
      setBusy(false);
      return;
    }
    navigate("/", { replace: true });
  };

  return <div className="grid min-h-[100svh] min-w-0 overflow-x-clip bg-[var(--surface)] text-[var(--text-primary)] md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
    <section className="flex min-h-[230px] flex-col justify-between bg-[var(--accent-700)] px-5 pb-6 pt-[max(20px,env(safe-area-inset-top))] text-[var(--surface)] sm:px-8 md:min-h-screen md:px-12 md:py-10 lg:px-16">
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-[var(--surface)] text-[var(--accent-700)]"><BookOpen size={20} strokeWidth={1.75}/></span><span className="text-[16px] font-semibold">Binary Academy</span></div>
      <div className="mt-8 max-w-lg md:my-auto md:py-16"><h1 className="text-[28px] font-semibold leading-tight md:text-[28px]">Learn ICT with concepts,<br className="hidden md:block"/> not memorization.</h1><p lang="bn" className="mt-3 text-[14px] text-[var(--surface)]">মুখস্থ নয়, বুঝে শেখা।</p></div>
      <p className="hidden text-[12px] text-[var(--surface)] md:block">Binary Academy · Learn with understanding</p>
    </section>
    <section className="flex items-center justify-center px-4 py-8 pb-[max(32px,env(safe-area-inset-bottom))] sm:px-8 md:px-10 lg:px-16">
      <div className="w-full max-w-[440px]"><div className="mb-6"><p className="text-[14px] font-medium text-[var(--text-secondary)]">Welcome back</p><h2 className="mt-2 text-[28px] font-semibold leading-tight">Sign in</h2><p className="mt-2 text-[14px] text-[var(--text-secondary)]">Use your phone number and password to continue.</p></div>
        <Card className="p-4 sm:p-6"><form className="space-y-5" onSubmit={submit}>
          <div className="relative"><Phone aria-hidden="true" size={20} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-[38px] text-[var(--text-muted)]"/><Input id="login-phone" label="Phone number" required type="tel" inputMode="numeric" autoComplete="username" value={phone} onChange={event => setPhone(event.target.value)} placeholder="01XXXXXXXXX" className="pl-10"/></div>
          <div className="relative"><LockKeyhole aria-hidden="true" size={20} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-[38px] text-[var(--text-muted)]"/><Input id="login-password" label="Password" required type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" className="pr-12 pl-10"/><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-1 top-[28px] grid min-h-11 min-w-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]">{showPassword ? <EyeOff size={20} strokeWidth={1.75}/> : <Eye size={20} strokeWidth={1.75}/>}</button></div>
          {error && <p role="alert" className="rounded-lg border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] px-3 py-2.5 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
          <Button type="submit" loading={busy} className="w-full">{busy ? "Signing in…" : <>Sign in <ArrowRight size={20} strokeWidth={1.75}/></>}</Button>
        </form><div className="mt-5 space-y-3 text-center text-[12px] text-[var(--text-muted)]"><p>First time? Use your phone number as your password. You will set a new one right away.</p><p>Forgot your password? Contact Binary Academy: <a className="underline" href="https://wa.me/8801580611996">WhatsApp</a> or <a className="underline" href="tel:+8801580611996">call +8801580611996</a>.</p></div></Card>
      </div>
    </section>
  </div>;
}
