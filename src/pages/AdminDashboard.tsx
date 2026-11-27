import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Skeleton } from "@/components/design-system";
import { useAuth } from "@/auth/AuthContext";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { DashboardCard } from "@/components/dashboard/DashboardCard";
import { OverviewZone } from "@/components/dashboard/OverviewZone";
import { ZoneNavigation } from "@/components/dashboard/ZoneNavigation";
import { useDashboardData } from "@/components/dashboard/useDashboardData";
import "@/components/dashboard/dashboard.css";

type Branch = "muktarpara" | "satpai" | "online";

export default function AdminDashboard() {
  const { user, profile, loading: authLoading, profileError } = useAuth();
  const [branch, setBranch] = useState<Branch | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const dashboard = useDashboardData({ branch, month, enabled: profile?.role === "admin" });

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const zone = (entry.target as HTMLElement).dataset.dashboardLazyZone;
        if (zone === "students") void dashboard.ensureStudents();
        if (zone === "academics") void dashboard.ensureAcademics();
        if ((entry.target as HTMLElement).hasAttribute("data-dashboard-index-sentinel")) void dashboard.ensureIndex();
      });
    }, { rootMargin: "600px 0px", threshold: 0 });
    document.querySelectorAll<HTMLElement>("[data-dashboard-lazy-zone], [data-dashboard-index-sentinel]").forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [authLoading, profile?.role, dashboard.ensureStudents, dashboard.ensureAcademics, dashboard.ensureIndex, dashboard.overview.data, dashboard.today.data, dashboard.today.loading, dashboard.today.error, dashboard.index.data, dashboard.index.error]);

  if (authLoading) return <div className="dash-theme"><main className="dash-page"><Skeleton className="h-14 w-1/2 rounded-xl"/><Skeleton className="mt-6 h-12 w-full rounded-full"/><div className="mt-6 grid grid-cols-2 gap-4"><Skeleton className="h-36 rounded-2xl"/><Skeleton className="h-36 rounded-2xl"/><Skeleton className="h-36 rounded-2xl"/><Skeleton className="h-36 rounded-2xl"/></div></main></div>;
  if (profileError) return <div role="alert" className="m-6 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-[var(--status-danger-text)]">{profileError}</div>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const onZoneNavigate = (zone: "overview" | "money" | "students" | "academics") => {
    if (zone === "students") void dashboard.ensureStudents();
    if (zone === "academics") void dashboard.ensureAcademics();
  };
  const name = profile.full_name || "Administrator";
  const updatedAt = dashboard.overview.data?.generated_at ?? null;

  return <div className="dash-theme"><main className="dash-page">
    <DashboardHeader branch={branch} month={month} updatedAt={updatedAt} name={name} onBranchChange={setBranch} onMonthChange={setMonth} onRefresh={() => void dashboard.refresh()}/>
    <ZoneNavigation onNavigate={onZoneNavigate}/>
    <div className="dash-content">
      <OverviewZone dashboard={dashboard}/>
      <section id="money" aria-labelledby="money-zone-title" className="dash-zone" data-dashboard-lazy-zone="money">
        <h2 id="money-zone-title" className="dash-zone-title">Money</h2>
        <DashboardCard title="Money" id="money-placeholder"><div className="dash-placeholder">Coming in part 2</div></DashboardCard>
      </section>
      <section id="students" aria-labelledby="students-zone-title" className="dash-zone" data-dashboard-lazy-zone="students">
        <h2 id="students-zone-title" className="dash-zone-title">Students</h2>
        <DashboardCard title="Students" id="students-placeholder"><div className="dash-placeholder">Coming in part 3</div></DashboardCard>
      </section>
      <section id="academics" aria-labelledby="academics-zone-title" className="dash-zone" data-dashboard-lazy-zone="academics">
        <h2 id="academics-zone-title" className="dash-zone-title">Academics</h2>
        <DashboardCard title="Academics" id="academics-placeholder"><div className="dash-placeholder">Coming in part 3</div></DashboardCard>
      </section>
    </div>
  </main></div>;
}
