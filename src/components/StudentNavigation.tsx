import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { Award, BarChart3, Bell, BookOpen, CalendarCheck, ChevronUp, ClipboardList, CreditCard, FolderOpen, Home, LockKeyhole, LogOut, Menu, Moon, Sun, Trophy, Video, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import BrandLogo from "@/components/BrandLogo";
import { useTheme } from "@/components/ThemeContext";

const links = [
  { to: "/student", label: "Home", icon: Home, end: true },
  { to: "/student/fees", label: "Fees", icon: CreditCard },
  { to: "/student/attendance", label: "Attendance", icon: CalendarCheck },
  { to: "/student/notices", label: "Notices", icon: Bell },
  { to: "/student/classes", label: "Classes", icon: Video },
  { to: "/student/quizzes", label: "Quizzes", icon: ClipboardList },
  { to: "/student/leaderboard", label: "Leaderboard", icon: BarChart3 },
  { to: "/student/achievements", label: "Achievements", icon: Trophy },
  { to: "/student/materials", label: "Materials", icon: FolderOpen },
  { to: "/student/results", label: "Results", icon: Award },
];
const phoneLinks = links.slice(0, 4);
const moreLinks = [...links.slice(4), { to: "/change-password", label: "Change password", icon: LockKeyhole }];

export default function StudentNavigation() {
  const { profile, signOut } = useAuth();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const name = profile?.full_name || "Student";
  const initial = name.slice(0, 1).toUpperCase();
  const currentPage = links.find(item => pathname === item.to || pathname.startsWith(`${item.to}/`))?.label ?? "Student";
  useEffect(() => { document.querySelector<HTMLElement>(".app-rail .nav-link[aria-current='page']")?.scrollIntoView({ block: "nearest" }); }, [pathname]);
  const ThemeToggle = () => {
    const { theme, toggleTheme } = useTheme();
    return (
      <button
        aria-label="Toggle dark mode"
        onClick={toggleTheme}
        className="rounded-full p-1.5 transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
      >
        {theme === "dark" ? <Sun size={18} strokeWidth={1.5}/> : <Moon size={18} strokeWidth={1.5}/>}
      </button>
    );
  };
  const Brand = () => <div className="flex items-center gap-3"><BrandLogo className="h-10 w-10 shrink-0 rounded-lg bg-white p-0.5"/><span className="brand-label text-[16px] font-semibold text-[var(--text-primary)]">Binary Academy</span></div>;
  const NavEntry = ({ item, mobile = false }: { item: typeof links[0]; mobile?: boolean }) => {
    const Icon = item.icon;
    return <NavLink key={item.to} to={item.to} end={item.end} title={item.label} aria-label={item.label} className={({ isActive }) => `nav-link relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"}`}><Icon size={20} strokeWidth={1.75}/><span className="nav-label">{item.label}</span></NavLink>;
  };
  return <>
    <aside className="app-rail no-print fixed inset-y-0 left-0 z-30 hidden h-dvh w-[72px] flex-col border-r border-[var(--border)] bg-[var(--surface)] px-2 py-5 dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl md:flex lg:w-[240px] lg:px-4 lg:py-6">
      <div className="mb-4 flex shrink-0 items-center gap-3 px-1 lg:mb-6 lg:px-2"><Brand/></div>
      <nav aria-label="Student navigation" className="sidebar-nav-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} title={label} aria-label={label} className={({ isActive }) => `nav-link relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"}`}><Icon size={20} strokeWidth={1.75}/><span className="nav-label">{label}</span></NavLink>)}</nav>
      <div className="shrink-0 border-t border-[var(--border)] pt-4"><div className="flex items-center gap-3 px-2 py-2"><span title={name} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-[14px] font-semibold text-[var(--text-secondary)]">{initial}</span><div className="user-details min-w-0 flex-1"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{name}</p><span className="inline-flex rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">Student</span></div><ThemeToggle/><button onClick={() => void signOut()} title="Log out" aria-label="Log out" className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><LogOut size={20} strokeWidth={1.75}/></button></div></div>
    </aside>
    <header className="no-print sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-900/80 md:hidden"><button onClick={() => setDrawerOpen(true)} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><Menu size={20} strokeWidth={1.75}/></button><BrandLogo className="h-9 w-9 shrink-0 rounded-lg bg-white p-0.5"/><span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[var(--text-primary)]">{currentPage}</span><details className="relative"><summary aria-label="Account menu" className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full bg-[var(--accent-50)] font-semibold text-[var(--accent-700)]">{initial}</summary><div className="soft-shadow absolute right-0 top-12 z-40 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{name}</p><p className="mb-2 text-[12px] text-[var(--text-muted)]">Student</p><ThemeToggle/><button onClick={() => void signOut()} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-[14px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><LogOut size={20} strokeWidth={1.75}/>Log out</button></div></details></header>
    {drawerOpen && (
      <>
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
        <aside className="fixed inset-y-0 left-0 z-50 w-[280px] bg-[var(--surface)] border-r border-[var(--border)] shadow-lg transform transition-transform duration-300 ease-in-out dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl">
          <div className="flex items-center justify-between px-4 py-4 border-b border-[var(--border)]">
            <Brand/>
            <button onClick={() => setDrawerOpen(false)} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><X size={20} strokeWidth={1.75}/></button>
          </div>
          <nav aria-label="Student navigation" className="sidebar-nav-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} title={label} aria-label={label} className={({ isActive }) => `nav-link relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"}`}><Icon size={20} strokeWidth={1.75}/><span className="nav-label">{label}</span></NavLink>)}</nav>
          <div className="border-t border-[var(--border)] pt-4 p-3"><div className="flex items-center gap-3"><span title={name} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-[14px] font-semibold text-[var(--text-secondary)]">{initial}</span><div className="user-details min-w-0 flex-1"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{name}</p><span className="inline-flex rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">Student</span></div><ThemeToggle/><button onClick={() => void signOut()} title="Log out" aria-label="Log out" className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><LogOut size={20} strokeWidth={1.75}/></button></div></div>
        </aside>
      </>
    )}
    <nav aria-label="Student navigation" className="no-print fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-slate-200/60 bg-white/90 px-2 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-10px_40px_rgba(0,0,0,0.05)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/80 md:hidden">{phoneLinks.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} aria-label={label} className={({ isActive }) => `flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 transition-all duration-300 ${isActive ? "scale-105 bg-teal-50 text-teal-500 dark:bg-teal-500/10 dark:text-teal-400" : "text-slate-400 dark:text-slate-400"}`}><Icon size={21}/><span className="max-w-full truncate text-[9px] font-black uppercase tracking-widest">{label}</span></NavLink>)}<button type="button" aria-haspopup="dialog" aria-expanded={moreOpen} onClick={() => setMoreOpen(true)} className="flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-slate-400 transition-all duration-300 dark:text-slate-400"><ChevronUp size={21}/><span className="text-[9px] font-black uppercase tracking-widest">More</span></button></nav>
    <Dialog.Root open={moreOpen} onOpenChange={setMoreOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-[var(--overlay-scrim)]"/><Dialog.Content className="sidebar-more-sheet soft-shadow fixed inset-x-0 bottom-0 z-50 max-h-[80dvh] overflow-y-auto overscroll-contain rounded-t-xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl"><div className="mb-4 flex items-center justify-between"><Dialog.Title className="text-[20px] font-semibold text-[var(--text-primary)]">More</Dialog.Title><Dialog.Close aria-label="Close menu" className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-[var(--surface-subtle)]"><X size={20} strokeWidth={1.75}/></Dialog.Close></div><nav aria-label="More student sections" className="space-y-1">{moreLinks.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMoreOpen(false)} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"}`}><Icon size={20} strokeWidth={1.75}/>{label}</NavLink>)}</nav></Dialog.Content></Dialog.Portal></Dialog.Root>
  </>;
}