import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Skeleton } from "@/components/design-system";
import { useAuth } from "@/auth/AuthContext";
import { AcademicsZone } from "@/components/dashboard/AcademicsZone";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { MoneyZone } from "@/components/dashboard/MoneyZone";
import { OverviewZone } from "@/components/dashboard/OverviewZone";
import { StudentsZone } from "@/components/dashboard/StudentsZone";
import { ZoneNavigation } from "@/components/dashboard/ZoneNavigation";
import { useDashboardData } from "@/components/dashboard/useDashboardData";
import "@/components/dashboard/dashboard.css";

type Branch = "muktarpara" | "satpai" | "online";
type Zone = "overview" | "money" | "students" | "academics";
type CollapsibleZone = Exclude<Zone, "overview">;

export default function AdminDashboard() {
  const { user, profile, loading: authLoading, profileError } = useAuth();
  const [branch, setBranch] = useState<Branch | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [phone, setPhone] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const [openZones, setOpenZones] = useState<Record<CollapsibleZone, boolean>>({ money: false, students: false, academics: false });
  const dashboard = useDashboardData({ branch, month, enabled: profile?.role === "admin", financeEnabled: !phone || openZones.money, studentsEnabled: !phone || openZones.students, academicsEnabled: !phone || openZones.academics });

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setPhone(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const onZoneNavigate = useCallback((zone: Zone) => {
    if (zone !== "overview") setOpenZones(current => ({ ...current, [zone]: true }));
    if (zone === "money") void dashboard.ensureFinance();
    if (zone === "students") void dashboard.ensureStudents();
    if (zone === "academics") void dashboard.ensureAcademics();
  }, [dashboard.ensureFinance, dashboard.ensureStudents, dashboard.ensureAcademics]);

  const toggleZone = useCallback((zone: CollapsibleZone) => {
    const willOpen = !openZones[zone];
    setOpenZones(current => ({ ...current, [zone]: !current[zone] }));
    if (!willOpen) return;
    if (zone === "money") void dashboard.ensureFinance();
    if (zone === "students") void dashboard.ensureStudents();
    if (zone === "academics") void dashboard.ensureAcademics();
  }, [openZones, dashboard.ensureFinance, dashboard.ensureStudents, dashboard.ensureAcademics]);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const zone = (entry.target as HTMLElement).dataset.dashboardLazyZone;
        if (zone === "money") void dashboard.ensureFinance();
        if (zone === "students") void dashboard.ensureStudents();
        if (zone === "academics") void dashboard.ensureAcademics();
        if ((entry.target as HTMLElement).hasAttribute("data-dashboard-index-sentinel")) void dashboard.ensureIndex();
      });
    }, { rootMargin: "600px 0px", threshold: 0 });
    document.querySelectorAll<HTMLElement>("[data-dashboard-lazy-zone], [data-dashboard-index-sentinel]").forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [authLoading, profile?.role, phone, openZones.money, openZones.students, openZones.academics, dashboard.ensureFinance, dashboard.ensureStudents, dashboard.ensureAcademics, dashboard.ensureIndex, dashboard.overview.data, dashboard.today.data, dashboard.today.loading, dashboard.today.error, dashboard.index.data, dashboard.index.error]);

  if (authLoading) return <div className="dash-theme"><main className="dash-page"><Skeleton className="h-14 w-1/2 rounded-xl"/><Skeleton className="mt-6 h-12 w-full rounded-full"/><div className="mt-6 grid grid-cols-2 gap-4"><Skeleton className="h-36 rounded-2xl"/><Skeleton className="h-36 rounded-2xl"/><Skeleton className="h-36 rounded-2xl"/><Skeleton className="h-36 rounded-2xl"/></div></main></div>;
  if (profileError) return <div role="alert" className="m-6 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-[var(--status-danger-text)]">{profileError}</div>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const name = profile.full_name || "Administrator";
  const updatedAt = dashboard.overview.data?.generated_at ?? null;

  return <div className="dash-theme"><main className="dash-page">
    <DashboardHeader branch={branch} month={month} updatedAt={updatedAt} name={name} onBranchChange={setBranch} onMonthChange={setMonth} onRefresh={() => void dashboard.refresh()}/>
    <ZoneNavigation onNavigate={onZoneNavigate}/>
    <div className="dash-content">
      <OverviewZone dashboard={dashboard}/>
      <MoneyZone dashboard={dashboard} open={openZones.money} phone={phone} onToggle={() => toggleZone("money")}/>
      <StudentsZone dashboard={dashboard} open={openZones.students} phone={phone} onToggle={() => toggleZone("students")}/>
      <AcademicsZone dashboard={dashboard} open={openZones.academics} phone={phone} onToggle={() => toggleZone("academics")}/>
    </div>
  </main></div>;
}
