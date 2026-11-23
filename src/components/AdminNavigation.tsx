import { useEffect, useState, type MouseEvent } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Bell, BookOpen, CalendarCheck, CalendarDays, ChevronUp, CircleHelp, ClipboardList, FolderOpen, Gauge, Inbox, LayoutDashboard, LockKeyhole, LogOut, Menu, Moon, ReceiptText, Sun, Trophy, Users, Video, Wallet, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { useAuth } from "@/auth/AuthContext";
import BrandLogo from "@/components/BrandLogo";
import { useTheme } from "@/components/ThemeContext";
import { Badge } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import "@/components/admin-navigation.css";

type NavigationItem = { to: string; label: string; icon: typeof LayoutDashboard; end?: boolean };
type Props = { allowNavigation?: () => boolean };
const links: NavigationItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/students", label: "Students", icon: Users },
  { to: "/admin/student-index", label: "Student Index", icon: Gauge },
  { to: "/admin/batches", label: "Batches", icon: CalendarDays },
  { to: "/admin/payments", label: "Payments", icon: ReceiptText },
  { to: "/admin/dues", label: "Dues", icon: Wallet },
  { to: "/admin/inquiries", label: "Applications", icon: Inbox },
  { to: "/admin/attendance", label: "Attendance", icon: CalendarCheck },
  { to: "/admin/notices", label: "Notices", icon: Bell },
  { to: "/admin/classes", label: "Classes", icon: Video },
  { to: "/admin/class-count", label: "Classes Conducted", icon: CalendarDays },
  { to: "/admin/materials", label: "Materials", icon: FolderOpen },
  { to: "/admin/exams", label: "Exams", icon: ClipboardList },
  { to: "/admin/quizzes", label: "Quizzes", icon: CircleHelp },
  { to: "/admin/topics", label: "Topics", icon: BookOpen },
  { to: "/admin/leaderboard", label: "Leaderboard", icon: Trophy },
];
const sections: { label: string; links: NavigationItem[] }[] = [
  { label: "Overview", links: links.filter(item => ["/admin", "/admin/student-index"].includes(item.to)) },
  { label: "Students", links: links.filter(item => ["/admin/inquiries", "/admin/students", "/admin/batches"].includes(item.to)) },
  { label: "Teaching", links: links.filter(item => ["/admin/attendance", "/admin/quizzes", "/admin/leaderboard", "/admin/topics", "/admin/exams", "/admin/classes", "/admin/class-count", "/admin/materials", "/admin/notices"].includes(item.to)) },
  { label: "Finance", links: links.filter(item => ["/admin/payments", "/admin/dues"].includes(item.to)) },
  { label: "Settings", links: [{ to: "/change-password", label: "Change password", icon: LockKeyhole }] },
];
const phoneLinks = links.slice(0, 4);
const moreLinks = [...links.slice(4), { to: "/change-password", label: "Change password", icon: LockKeyhole }];

export default function AdminNavigation({ allowNavigation }: Props = {}) {
  const { profile, signOut } = useAuth();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newInquiryCount, setNewInquiryCount] = useState(0);
  const name = profile?.full_name || "Administrator";
  const pageTitle = links.find(item => pathname === item.to || pathname.startsWith(`${item.to}/`))?.label ?? "Admin";
  const initial = name.slice(0, 1).toUpperCase();
  useEffect(() => {
    document.querySelector<HTMLElement>(".app-rail .nav-link[aria-current='page']")?.scrollIntoView({ block: "nearest" });
  }, [pathname]);
  useEffect(() => {
    const loadCount = async () => {
      const { count } = await supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("status", "new");
      if (count != null) setNewInquiryCount(count);
    };
    void loadCount();
    window.addEventListener("inquiries:changed", loadCount);
    return () => window.removeEventListener("inquiries:changed", loadCount);
  }, []);
  const guarded = (event: MouseEvent<HTMLAnchorElement>) => { if (allowNavigation && !allowNavigation()) event.preventDefault(); };
  const Brand = () => <div className="flex items-center gap-3"><BrandLogo className="h-10 w-10 shrink-0 rounded-lg bg-white p-0.5"/><span className="brand-label text-[16px] font-semibold text-[var(--text-primary)]">Binary Academy</span></div>;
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
  const NavEntry = ({ item, mobile = false, desktopRail = !mobile }: { item: NavigationItem; mobile?: boolean; desktopRail?: boolean }) => {
    const Icon = item.icon;
    return <NavLink to={item.to} end={item.end} onClick={guarded} title={!mobile ? item.label : undefined} aria-label={!mobile ? `${item.label}${item.label === "Applications" && newInquiryCount ? `, ${newInquiryCount} new` : ""}` : undefined} data-tooltip={desktopRail ? item.label : undefined} className={({ isActive }) => `nav-link relative flex min-h-10 items-center gap-3 rounded-lg text-[14px] font-medium transition-colors duration-150 ${mobile ? "flex-1 flex-col justify-center gap-1 px-1 py-1 text-[12px]" : "px-3 py-2"} ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"}`}>
      <Icon size={20} strokeWidth={1.75}/><span className="nav-label">{item.label}</span>{item.label === "Applications" && newInquiryCount > 0 && <Badge tone="danger">{newInquiryCount}</Badge>}
    </NavLink>;
  };
  return <>
    <aside className="app-rail admin-icon-rail no-print fixed inset-y-0 left-0 z-30 hidden h-dvh w-[72px] flex-col border-r border-[var(--border)] bg-[var(--surface)] px-2 py-5 dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl md:flex lg:w-[240px] lg:px-4 lg:py-6"><div className="mb-4 flex shrink-0 items-center gap-3 px-1 lg:mb-6 lg:px-2"><Brand/></div><nav aria-label="Admin navigation" className="sidebar-nav-scroll min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">{sections.map(section => <section key={section.label} title={section.label} className="mb-4"><h2 className="mb-1 hidden px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] lg:block">{section.label}</h2><div className="flex flex-col gap-1">{section.links.map(item => <NavEntry key={item.to} item={item}/>)}</div></section>)}</nav><div className="shrink-0 border-t border-[var(--border)] pt-4"><div className="flex items-center gap-3 px-2 py-2"><span aria-hidden="true" title={name} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-[14px] font-semibold text-[var(--text-secondary)]">{initial}</span><div className="user-details min-w-0 flex-1"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{name}</p><span className="inline-flex rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">Admin</span></div><ThemeToggle/><button onClick={() => void signOut()} title="Log out" aria-label="Log out" className="grid min-h-10 min-w-10 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"><LogOut size={20} strokeWidth={1.75}/></button></div></div></aside>
    <header className="no-print fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl md:hidden"><button onClick={() => setDrawerOpen(true)} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><Menu size={20} strokeWidth={1.75}/></button><BrandLogo className="h-9 w-9 shrink-0 rounded-lg bg-white p-0.5"/><span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[var(--text-primary)]">{pageTitle}</span><details className="relative"><summary aria-label="Account menu" className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full bg-[var(--accent-50)] text-[14px] font-semibold text-[var(--accent-700)]">{initial}</summary><div className="soft-shadow absolute right-0 top-12 z-40 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{name}</p><p className="mb-2 text-[12px] text-[var(--text-muted)]">Admin</p><ThemeToggle/><button onClick={() => void signOut()} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-[14px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><LogOut size={20} strokeWidth={1.75}/>Log out</button></div></details></header>
    {drawerOpen && (
      <>
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
        <aside className="fixed inset-y-0 left-0 z-50 w-[280px] bg-[var(--surface)] border-r border-[var(--border)] shadow-lg transform transition-transform duration-300 ease-in-out dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl">
          <div className="flex items-center justify-between px-4 py-4 border-b border-[var(--border)]">
            <Brand/>
            <button onClick={() => setDrawerOpen(false)} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><X size={20} strokeWidth={1.75}/></button>
          </div>
          <nav aria-label="Admin navigation" className="sidebar-nav-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">{sections.map(section => <section key={section.label} className="mb-4"><h2 className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{section.label}</h2><div className="flex flex-col gap-1">{section.links.map(item => <NavEntry key={item.to} item={item}/>)}</div></section>)}</nav>
          <div className="border-t border-[var(--border)] pt-4 p-3"><div className="flex items-center gap-3"><span aria-hidden="true" title={name} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-[14px] font-semibold text-[var(--text-secondary)]">{initial}</span><div className="user-details min-w-0 flex-1"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{name}</p><span className="inline-flex rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">Admin</span></div><ThemeToggle/><button onClick={() => void signOut()} title="Log out" aria-label="Log out" className="grid min-h-10 min-w-10 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"><LogOut size={20} strokeWidth={1.75}/></button></div></div>
        </aside>
      </>
    )}
    <nav aria-label="Admin navigation" className="no-print fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-[var(--border)] bg-[var(--surface)] px-2 pb-[env(safe-area-inset-bottom)] pt-1 dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl md:hidden">{phoneLinks.map(item => <NavEntry key={item.to} item={item} mobile/>)}<button type="button" aria-haspopup="dialog" aria-expanded={moreOpen} onClick={() => setMoreOpen(true)} className="flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[12px] font-medium text-[var(--text-secondary)]"><ChevronUp size={20} strokeWidth={1.75}/><span>More</span></button></nav>
    <Dialog.Root open={moreOpen} onOpenChange={setMoreOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-[var(--overlay-scrim)]"/><Dialog.Content className="sidebar-more-sheet soft-shadow fixed inset-x-0 bottom-0 z-50 max-h-[80dvh] overflow-y-auto overscroll-contain rounded-t-xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl"><div className="mb-4 flex items-center justify-between"><Dialog.Title className="text-[20px] font-semibold text-[var(--text-primary)]">More</Dialog.Title><Dialog.Close aria-label="Close menu" className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-[var(--surface-subtle)]"><X size={20} strokeWidth={1.75}/></Dialog.Close></div><nav aria-label="More admin sections" className="space-y-1">{moreLinks.map(item => <NavLink key={item.to} to={item.to} onClick={event => { guarded(event); if (!event.defaultPrevented) setMoreOpen(false); }} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"}`}><item.icon size={20} strokeWidth={1.75}/>{item.label}{item.label === "Applications" && newInquiryCount > 0 && <Badge tone="danger">{newInquiryCount}</Badge>}</NavLink>)}</nav></Dialog.Content></Dialog.Portal></Dialog.Root>
  </>;
}