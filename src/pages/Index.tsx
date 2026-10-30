import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, BrandMark, Input } from "@/components/design-system";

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

  return <main className="grid min-h-screen overflow-x-clip bg-[var(--surface)] text-[var(--text-primary)] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <section className="flex min-h-[220px] flex-col justify-between bg-[var(--accent-700)] px-5 pb-6 pt-[max(1.25rem,env(safe-area-inset-top))] text-[var(--surface)] sm:px-8 md:min-h-screen md:px-12 md:py-10 lg:px-16">
      <div className="flex items-center gap-3"><BrandMark className="h-9 w-9 rounded-lg bg-[var(--surface)] text-[var(--accent-700)]"/><div><p className="text-base font-semibold">Binary Academy</p><p className="text-xs text-[var(--accent-100)]">Learning, made clear.</p></div></div>
      <div className="mt-8 max-w-xl md:my-auto md:py-12"><BookOpen size={20} strokeWidth={1.75} className="mb-6 text-[var(--accent-100)]"/><h1 className="text-[28px] font-semibold leading-tight">Learn ICT with concepts, not memorization.</h1><p className="mt-3 text-sm text-[var(--accent-100)]">মুখস্থ নয়, বুঝে শেখা।</p></div>
      <p className="hidden text-xs text-[var(--accent-100)] md:block">Binary Academy · Student and staff portal</p>
    </section>
    <section className="flex items-center justify-center px-4 py-8 sm:px-8 md:px-10 md:py-12">
      <div className="w-full max-w-[420px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 md:p-8"><div className="mb-6"><p className="text-sm font-medium text-[var(--accent-700)]">Welcome back</p><h2 className="mt-2 text-xl font-semibold">Sign in to your account</h2><p className="mt-2 text-sm text-[var(--text-secondary)]">Use the phone number associated with your academy account.</p></div>
        <form className="space-y-5" onSubmit={submit}>
          <Input id="login-phone" label="Phone number" required type="tel" inputMode="numeric" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="01XXXXXXXXX"/>
          <div className="ds-field"><label htmlFor="login-password" className="ds-label">Password</label><div className="relative"><input id="login-password" required type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" className="ds-control pr-12"/><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-1 top-1 grid min-h-10 min-w-10 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]">{showPassword ? <EyeOff size={20} strokeWidth={1.75}/> : <Eye size={20} strokeWidth={1.75}/>}</button></div></div>
          {error && <p role="alert" className="rounded-lg border border-[var(--status-danger-text)] bg-[var(--status-danger-bg)] px-3 py-2 text-sm text-[var(--status-danger-text)]">{error}</p>}
          <Button type="submit" variant="primary" loading={busy} className="w-full">{busy ? "Signing in…" : <>Sign in <ArrowRight size={20} strokeWidth={1.75}/></>}</Button>
        </form>
        <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">Forgot password? Contact the academy.</p>
      </div>
    </section>
  </main>;
}
