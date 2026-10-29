import { NavLink } from "react-router-dom";
import type { MouseEvent } from "react";
import { BookOpen, CalendarCheck, CalendarDays, LayoutDashboard, ReceiptText, Users, Wallet } from "lucide-react";

type Props = { role: "admin" | "teacher"; allowNavigation?: () => boolean };

export default function StaffNavigation({ role, allowNavigation }: Props) {
  const links = role === "teacher" ? [
    { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/teacher/attendance", label: "Attendance", icon: CalendarCheck, end: false },
  ] : [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/admin/students", label: "Students", icon: Users, end: false },
    { to: "/admin/batches", label: "Batches", icon: CalendarDays, end: false },
    { to: "/admin/payments", label: "Payments", icon: ReceiptText, end: false },
    { to: "/admin/dues", label: "Dues", icon: Wallet, end: false },
    { to: "/admin/attendance", label: "Attendance", icon: CalendarCheck, end: false },
  ];
  const guarded = (event: MouseEvent<HTMLAnchorElement>) => { if (allowNavigation && !allowNavigation()) event.preventDefault(); };
  return <>
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-200 bg-white px-5 py-7 lg:flex"><div className="mb-10 flex items-center gap-3 px-2"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white"><BookOpen size={21}/></div><div><p className="text-sm font-bold text-slate-900">Binary Academy</p><p className="text-xs text-slate-500">{role === "admin" ? "Admin" : "Teacher"} portal</p></div></div><nav className="space-y-1">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={guarded} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${isActive ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}><Icon size={18}/>{label}</NavLink>)}</nav></aside>
    <nav aria-label={`${role} navigation`} className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 px-1.5 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={guarded} className={({ isActive }) => `flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[10px] font-semibold sm:text-[11px] ${isActive ? "text-blue-700" : "text-slate-500"}`}><Icon size={18}/>{label}</NavLink>)}</nav>
  </>;
}
