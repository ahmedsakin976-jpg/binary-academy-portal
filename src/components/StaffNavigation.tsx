import type { MouseEvent } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Bell, BookOpen, CalendarCheck, CircleHelp, ClipboardList, FolderOpen, LayoutDashboard, LogOut, Video } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";

type Props = { role?: "admin" | "teacher"; allowNavigation?: () => boolean };
const links = [
  { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/teacher/attendance", label: "Attendance", icon: CalendarCheck, end: false },
  { to: "/teacher/notices", label: "Notices", icon: Bell, end: false },
  { to: "/teacher/classes", label: "Classes", icon: Video, end: false },
  { to: "/teacher/materials", label: "Materials", icon: FolderOpen, end: false },
  { to: "/teacher/exams", label: "Exams", icon: ClipboardList, end: false },
  { to: "/teacher/quizzes", label: "Quizzes", icon: CircleHelp, end: false },
];

export default function StaffNavigation({ role = "teacher", allowNavigation }: Props) {
  const { profile, signOut } = useAuth();
  const { pathname } = useLocation();
  if (role === "admin") return <AdminNavigation allowNavigation={allowNavigation}/>;
  const name = profile?.full_name || "Teacher";
  const pageTitle = links.find(item => pathname === item.to || pathname.startsWith(`${item.to}/`))?.label ?? "Teacher";
  const initial = name.slice(0, 1).toUpperCase();
  const guarded = (event: MouseEvent<HTMLAnchorElement>) => { if (allowNavigation && !allowNavigation()) event.preventDefault(); };
  return <>
    <aside className="app-rail no-print fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col border-r border-[var(--border)] bg-[var(--surface)] px-2 py-5 md:flex lg:w-[240px] lg:px-4 lg:py-6"><div className="mb-8 flex items-center gap-3 px-1 lg:px-2"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--accent-600)] text-[var(--surface)]"><BookOpen size={20} strokeWidth={1.75}/></span><span className="brand-label text-[16px] font-semibold text-[var(--text-primary)]">Binary Academy</span></div><nav aria-label="Teacher navigation" className="flex flex-1 flex-col gap-1">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} title={label} aria-label={label} onClick={guarded} className={({ isActive }) => `nav-link relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors duration-150 ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"}`}><Icon size={20} strokeWidth={1.75}/><span className="nav-label">{label}</span></NavLink>)}</nav><div className="border-t border-[var(--border)] pt-4"><div className="flex items-center gap-3 px-2 py-2"><span title={name} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-[14px] font-semibold text-[var(--text-secondary)]">{initial}</span><div className="user-details min-w-0 flex-1"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{name}</p><span className="inline-flex rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">Teacher</span></div><button onClick={() => void signOut()} title="Log out" aria-label="Log out" className="grid min-h-10 min-w-10 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><LogOut size={20} strokeWidth={1.75}/></button></div></div></aside>
    <header className="no-print fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 md:hidden"><span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--accent-600)] text-[var(--surface)]"><BookOpen size={20} strokeWidth={1.75}/></span><span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[var(--text-primary)]">{pageTitle}</span><details className="relative"><summary aria-label="Account menu" className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full bg-[var(--accent-50)] text-[14px] font-semibold text-[var(--accent-700)]">{initial}</summary><div className="soft-shadow absolute right-0 top-12 z-40 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"><p className="truncate text-[14px] font-medium text-[var(--text-primary)]">{name}</p><p className="mb-2 text-[12px] text-[var(--text-muted)]">Teacher</p><button onClick={() => void signOut()} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-[14px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><LogOut size={20} strokeWidth={1.75}/>Log out</button></div></details></header>
    <nav aria-label="Teacher navigation" className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border)] bg-[var(--surface)] px-2 pb-[env(safe-area-inset-bottom)] pt-1 md:hidden">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={guarded} aria-label={label} className={({ isActive }) => `flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[12px] font-medium ${isActive ? "text-[var(--accent-700)]" : "text-[var(--text-secondary)]"}`}><Icon size={20} strokeWidth={1.75}/><span className="max-w-full truncate">{label}</span></NavLink>)}</nav>
  </>;
}
