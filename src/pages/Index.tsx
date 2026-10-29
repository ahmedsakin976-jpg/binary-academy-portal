import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Eye, EyeOff, LockKeyhole, Phone } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";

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

  return (
    <main className="min-h-screen bg-[#f5f8ff] text-slate-900 md:grid md:grid-cols-[1fr_1fr]">
      <section className="relative flex min-h-[300px] flex-col overflow-hidden bg-[#1756d1] px-7 pb-8 pt-7 text-white md:min-h-screen md:px-14 md:py-12">
        <div className="absolute -right-24 -top-28 h-72 w-72 rounded-full border border-white/10 md:h-[420px] md:w-[420px]" />
        <div className="absolute -bottom-40 -left-20 h-80 w-80 rounded-full bg-blue-400/20 blur-2xl" />
        <div className="relative flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-blue-700 shadow-lg shadow-blue-950/10"><BookOpen size={23} strokeWidth={2.4} /></div>
          <div><p className="text-sm font-bold tracking-wide">BINARY ACADEMY</p><p className="text-[11px] text-blue-100">LEARN · GROW · ACHIEVE</p></div>
        </div>
        <div className="relative mt-12 md:my-auto md:max-w-lg">
          <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-50">শেখার নতুন যাত্রা</span>
          <h1 className="mt-5 text-3xl font-bold leading-tight md:text-5xl md:leading-[1.2]">জ্ঞানই হোক<br className="hidden md:block" /> আগামীর শক্তি</h1>
          <p className="mt-3 max-w-md text-sm leading-7 text-blue-100 md:mt-5 md:text-base">আপনার শেখা, শেখানো এবং এগিয়ে যাওয়ার প্রতিটি পদক্ষেপে আমরা আছি পাশে।</p>
          <div className="mt-7 flex items-center gap-3 text-xs text-blue-100 md:mt-10"><span className="flex -space-x-2"><i className="h-8 w-8 rounded-full border-2 border-[#1756d1] bg-amber-300"/><i className="h-8 w-8 rounded-full border-2 border-[#1756d1] bg-cyan-300"/><i className="h-8 w-8 rounded-full border-2 border-[#1756d1] bg-rose-300"/></span><span>একসাথে এগিয়ে চলি</span></div>
        </div>
        <p className="relative mt-8 hidden text-xs text-blue-200 md:block">© Binary Academy Portal</p>
      </section>

      <section className="flex items-center justify-center px-5 py-9 md:px-10 md:py-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 md:mb-10"><p className="text-sm font-semibold text-blue-700">স্বাগতম</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">আপনার অ্যাকাউন্টে<br className="sm:hidden"/> লগইন করুন</h2><p className="mt-2 text-sm text-slate-500">পোর্টালে প্রবেশ করতে তথ্য দিন</p></div>
          <form className="space-y-5" onSubmit={submit}>
            <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">মোবাইল নম্বর</span><span className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 shadow-sm transition focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100"><Phone size={18} className="shrink-0 text-slate-400"/><input required type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"/></span></label>
            <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">পাসওয়ার্ড</span><span className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 shadow-sm transition focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100"><LockKeyhole size={18} className="shrink-0 text-slate-400"/><input required type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="আপনার পাসওয়ার্ড লিখুন" className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"/><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"} className="text-slate-400 hover:text-slate-600">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70">{busy ? "লগইন হচ্ছে…" : <>লগইন করুন <ArrowRight size={17}/></>}</button>
          </form>
          <div className="mt-7 flex items-center justify-center gap-2 text-xs text-slate-400"><LockKeyhole size={13}/><span>আপনার তথ্য সুরক্ষিত</span></div>
        </div>
      </section>
    </main>
  );
}
