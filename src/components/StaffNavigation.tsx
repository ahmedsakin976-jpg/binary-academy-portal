import type { MouseEvent } from "react";
import { NavLink } from "react-router-dom";
import { BookOpen, CalendarCheck, CalendarDays, LayoutDashboard, MoreHorizontal, ReceiptText, Users, Wallet, LogOut } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { BrandMark } from "@/components/design-system";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type Props = { role: "admin" | "teacher"; allowNavigation?: () => boolean };
const adminLinks = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/students", label: "Students", icon: Users, end: false },
  { to: "/admin/batches", label: "Batches", icon: CalendarDays, end: false },
  { to: "/admin/payments", label: "Payments", icon: ReceiptText, end: false },
  { to: "/admin/dues", label: "Dues", icon: Wallet, end: false },
  { to: "/admin/attendance", label: "Attendance", icon: CalendarCheck, end: false },
];
const teacherLinks = [
  { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/teacher/attendance", label: "Attendance", icon: CalendarCheck, end: false },
];

export default function StaffNavigation({ role, allowNavigation }: Props) {
  const { profile, signOut } = useAuth();
  const links = role === "admin" ? adminLinks : teacherLinks;
  const mobileLinks = role === "admin" ? links.slice(0, 4) : links;
  const extraLinks = role === "admin" ? links.slice(4) : [];
  const guarded = (event: MouseEvent<HTMLAnchorElement>) => { if (allowNavigation && !allowNavigation()) event.preventDefault(); };
  const roleLabel = role === "admin" ? "Admin" : "Teacher";
  const initials = profile?.full_name?.trim().split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase() || roleLabel[0];
  const accountMenu = <DropdownMenu><DropdownMenuTrigger asChild><button aria-label="Open account menu" className="grid h-9 w-9 place-items-center rounded-full bg-[var(--accent-50)] text-sm font-semibold text-[var(--accent-700)] focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]">{initials}</button></DropdownMenuTrigger><DropdownMenuContent align="end" className="z-[60] min-w-52 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--text-primary)] shadow-[var(--floating-shadow)]"><DropdownMenuLabel className="px-3 py-2 font-medium"><span className="block truncate">{profile?.full_name || roleLabel}</span><span className="mt-1 block text-xs font-normal text-[var(--text-muted)]">{roleLabel}</span></DropdownMenuLabel><DropdownMenuSeparator className="bg-[var(--border)]"/><DropdownMenuItem onSelect={() => void signOut()} className="min-h-11 cursor-pointer rounded-lg px-3 text-sm text-[var(--text-secondary)] focus:bg-[var(--surface-subtle)]"><LogOut size={16} className="mr-2"/>Log out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;
  const linkClass = ({ isActive }: { isActive: boolean }) => `ds-nav-link ${isActive ? "text-[var(--accent-700)]" : ""}`;

  return <>
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 md:hidden"><div className="flex items-center gap-2"><BrandMark className="h-8 w-8"/><span className="text-base font-semibold text-[var(--text-primary)]">Binary Academy</span></div>{accountMenu}</header>
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[72px] flex-col border-r border-[var(--border)] bg-[var(--surface)] px-2 py-5 md:flex lg:w-60 lg:px-4 lg:py-6"><div className="mb-8 flex items-center justify-center gap-3 lg:justify-start lg:px-2"><BrandMark className="h-8 w-8 shrink-0"/><div className="hidden min-w-0 lg:block"><p className="truncate text-base font-semibold text-[var(--text-primary)]">Binary Academy</p><p className="text-xs text-[var(--text-muted)]">{roleLabel} portal</p></div></div><nav aria-label={`${roleLabel} navigation`} className="space-y-1">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={guarded} title={label} aria-label={label} className={({ isActive }) => `${linkClass({ isActive })} md:justify-center md:px-0 lg:justify-start lg:px-3`}><Icon size={20} strokeWidth={1.75}/><span className="md:sr-only lg:not-sr-only">{label}</span></NavLink>)}</nav><div className="mt-auto border-t border-[var(--border)] pt-4"><div className="mb-3 hidden items-center gap-2 lg:flex"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-secondary)]">{initials}</span><div className="min-w-0"><p className="truncate text-sm font-medium text-[var(--text-primary)]">{profile?.full_name || roleLabel}</p><p className="text-xs text-[var(--text-muted)]">{roleLabel}</p></div></div><button onClick={() => void signOut()} aria-label="Log out" title="Log out" className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] lg:justify-start lg:px-3"><LogOut size={18} strokeWidth={1.75}/><span className="md:sr-only lg:not-sr-only">Log out</span></button></div></aside>
    <nav aria-label={`${roleLabel} mobile navigation`} className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-[var(--border)] bg-[var(--surface)] px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 md:hidden">{mobileLinks.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={guarded} className={({ isActive }) => `flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-medium ${isActive ? "bg-[var(--accent-50)] text-[var(--accent-700)]" : "text-[var(--text-secondary)]"}`}><Icon size={20} strokeWidth={1.75}/>{label}</NavLink>)}{extraLinks.length > 0 && <Sheet><SheetTrigger asChild><button className="flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-medium text-[var(--text-secondary)]"><MoreHorizontal size={20} strokeWidth={1.75}/>More</button></SheetTrigger><SheetContent side="bottom" className="rounded-t-xl border-[var(--border)] bg-[var(--surface)] pb-[max(1rem,env(safe-area-inset-bottom))]"><SheetHeader className="text-left"><SheetTitle className="text-base font-semibold text-[var(--text-primary)]">More sections</SheetTitle></SheetHeader><nav className="mt-3 grid gap-1">{extraLinks.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={guarded} className={linkClass}><Icon size={20} strokeWidth={1.75}/>{label}</NavLink>)}</nav></SheetContent></Sheet>}</nav>
  </>;
}
