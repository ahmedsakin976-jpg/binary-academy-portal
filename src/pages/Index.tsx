import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Phone, AlertCircle, Sparkles } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import BrandLogo from "@/components/BrandLogo";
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

  return (
    <div className="flex flex-col md:flex-row min-h-[100svh] min-w-0 overflow-x-clip bg-slate-50 dark:bg-slate-950 transition-colors duration-500">
      
      {/* Left Panel: Animated Branding Hero */}
      <section className="relative flex flex-col justify-between md:w-5/12 lg:w-1/2 bg-gradient-to-br from-indigo-600 via-blue-600 to-indigo-900 text-white px-6 py-10 sm:px-12 md:py-12 overflow-hidden shrink-0 shadow-2xl z-10">
        
        {/* Abstract Glassmorphic Background Elements */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-white/10 rounded-full blur-3xl animate-pulse" style={{ animationDuration: '8s' }} />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl animate-pulse" style={{ animationDuration: '10s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSIvPjwvc3ZnPg==')] opacity-30 mix-blend-overlay pointer-events-none" />

        {/* Logo Area */}
        <div className="relative z-10 animate-in fade-in slide-in-from-left-8 duration-700">
          <BrandLogo className="h-28 w-28 rounded-2xl bg-white p-2 shadow-lg sm:h-32 sm:w-32" />
        </div>
        
        {/* Main Copy */}
        <div className="relative z-10 mt-12 mb-8 md:my-auto animate-in fade-in slide-in-from-left-8 duration-700 delay-150">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-black uppercase tracking-widest text-blue-100 mb-6 backdrop-blur-sm">
            <Sparkles size={14} className="text-blue-300"/> The Future of Learning
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.1] tracking-tighter drop-shadow-lg">
            Learn ICT with <br className="hidden lg:block"/> concepts, <br className="hidden lg:block"/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-200 to-indigo-100">not memorization.</span>
          </h1>
          <p lang="bn" className="mt-6 text-lg sm:text-xl font-medium text-blue-100/90 drop-shadow">
            মুখস্থ নয়, বুঝে শেখা।
          </p>
        </div>
        
        {/* Footer Text */}
        <p className="relative z-10 hidden md:block text-xs font-bold uppercase tracking-widest text-white/50 animate-in fade-in duration-1000 delay-300">
          Binary Academy &copy; {new Date().getFullYear()} · Learn with understanding
        </p>
      </section>

      {/* Right Panel: Login Form */}
      <section className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16 relative z-0">
        <div className="w-full max-w-[440px] animate-in fade-in slide-in-from-bottom-12 duration-700 delay-200">
          
          <div className="mb-8 text-center md:text-left">
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">Welcome back</h2>
            <p className="mt-2 text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Sign in to your account</p>
          </div>
          
          <Card className="p-6 sm:p-8 bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.06)] dark:shadow-indigo-500/5 border border-slate-100 dark:border-white/10 backdrop-blur-xl">
            <form className="space-y-6" onSubmit={submit}>
              
              {/* Phone Input Group */}
              <div className="relative group">
                <div className="absolute left-4 top-[38px] text-slate-400 group-focus-within:text-blue-500 dark:text-slate-500 dark:group-focus-within:text-indigo-400 transition-colors pointer-events-none z-10">
                  <Phone size={20} strokeWidth={2.5} />
                </div>
                <Input 
                  id="login-phone" 
                  label="Phone number" 
                  required 
                  type="tel" 
                  inputMode="numeric" 
                  autoComplete="username" 
                  value={phone} 
                  onChange={event => setPhone(event.target.value)} 
                  placeholder="01XXXXXXXXX" 
                  className="pl-12 h-14 rounded-2xl bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white font-bold transition-all focus:ring-2 focus:ring-blue-500 dark:focus:ring-indigo-500"
                />
              </div>
              
              {/* Password Input Group */}
              <div className="relative group">
                <div className="absolute left-4 top-[38px] text-slate-400 group-focus-within:text-blue-500 dark:text-slate-500 dark:group-focus-within:text-indigo-400 transition-colors pointer-events-none z-10">
                  <LockKeyhole size={20} strokeWidth={2.5} />
                </div>
                <Input 
                  id="login-password" 
                  label="Password" 
                  required 
                  type={showPassword ? "text" : "password"} 
                  autoComplete="current-password" 
                  value={password} 
                  onChange={event => setPassword(event.target.value)} 
                  placeholder="Enter your password" 
                  className="pl-12 pr-12 h-14 rounded-2xl bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white font-bold transition-all focus:ring-2 focus:ring-blue-500 dark:focus:ring-indigo-500"
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(value => !value)} 
                  aria-label={showPassword ? "Hide password" : "Show password"} 
                  className="absolute right-2 top-[31px] h-10 w-10 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors z-10"
                >
                  {showPassword ? <EyeOff size={18} strokeWidth={2.5}/> : <Eye size={18} strokeWidth={2.5}/>}
                </button>
              </div>
              
              {/* Error Message */}
              {error && (
                <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-500/10 p-4 text-sm font-bold text-red-700 dark:text-red-400 animate-in zoom-in-95 duration-300">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" strokeWidth={2.5}/>
                  <span>{error}</span>
                </div>
              )}
              
              {/* Submit Button */}
              <Button 
                type="submit" 
                loading={busy} 
                className="w-full h-14 rounded-2xl bg-slate-900 dark:bg-indigo-600 hover:bg-blue-600 dark:hover:bg-indigo-500 text-white font-black uppercase tracking-widest text-sm shadow-lg shadow-slate-900/10 dark:shadow-indigo-600/20 transition-all active:scale-[0.98] group flex items-center justify-center gap-2"
              >
                {busy ? (
                  "Signing in…"
                ) : (
                  <>Sign in <ArrowRight size={18} strokeWidth={3} className="group-hover:translate-x-1 transition-transform" /></>
                )}
              </Button>

            </form>
            
            {/* Help Text */}
            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-white/5 space-y-4 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
              <p className="bg-slate-50 dark:bg-white/5 p-3 rounded-xl border border-slate-100 dark:border-transparent">
                <span className="font-bold text-slate-700 dark:text-slate-300">First time?</span> Use your phone number as your password. You will set a new one immediately.
              </p>
              <p>
                Forgot your password? Contact Binary Academy: <br className="sm:hidden" />
                <a className="font-bold text-blue-600 dark:text-indigo-400 hover:underline mx-1" href="https://wa.me/8801580611996">WhatsApp</a> or 
                <a className="font-bold text-blue-600 dark:text-indigo-400 hover:underline mx-1" href="tel:+8801580611996">Call +8801580611996</a>
              </p>
            </div>

          </Card>
        </div>
      </section>
      
    </div>
  );
}