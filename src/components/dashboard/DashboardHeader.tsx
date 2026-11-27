import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Moon, RefreshCw, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeContext";
import { Button } from "@/components/design-system";
import { getInitials, updatedLabel } from "@/components/dashboard/dashboard-format";

type Branch = "muktarpara" | "satpai" | "online";
const branches: { value: Branch | null; label: string }[] = [
  { value: null, label: "All" }, { value: "muktarpara", label: "Muktarpara" }, { value: "satpai", label: "Satpai" }, { value: "online", label: "Online" },
];

function monthOptions() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const year = Number(parts.find(part => part.type === "year")?.value);
  const month = Number(parts.find(part => part.type === "month")?.value) - 1;
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - index - 1, 15));
    return {
      value: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`,
      label: new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", month: "long", year: "numeric" }).format(date),
    };
  });
}

function UpdatedAgo({ timestamp }: { timestamp: string | null }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = window.setInterval(() => setTick(value => value + 1), 60000);
    return () => window.clearInterval(interval);
  }, []);
  return <span className="dash-updated">{updatedLabel(timestamp)}</span>;
}

export function DashboardHeader({ branch, month, updatedAt, name, onBranchChange, onMonthChange, onRefresh }: {
  branch: Branch | null;
  month: string | null;
  updatedAt: string | null;
  name: string;
  onBranchChange: (branch: Branch | null) => void;
  onMonthChange: (month: string | null) => void;
  onRefresh: () => void;
}) {
  const months = useMemo(monthOptions, []);
  const { theme, toggleTheme } = useTheme();
  const currentName = name || "Administrator";
  return <header className="dash-header">
    <div className="dash-header-main">
      <div><h1 className="dash-title">Dashboard</h1><p lang="bn" className="dash-subtitle">আপনার একাডেমির সারসংক্ষেপ</p></div>
    </div>
    <div className="dash-header-filters">
      <label className="dash-month-control"><CalendarDays size={17}/><span className="sr-only">Month</span><select aria-label="Filter by month" value={month ?? ""} onChange={event => onMonthChange(event.target.value || null)}><option value="">Current month</option>{months.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <div className="dash-branch-control" role="group" aria-label="Filter by branch">{branches.map(item => <button key={item.label} type="button" aria-pressed={branch === item.value} onClick={() => onBranchChange(item.value)}>{item.label}</button>)}</div>
    </div>
    <div className="dash-header-meta">
      <UpdatedAgo timestamp={updatedAt}/>
      <Button variant="ghost" className="dash-refresh" onClick={onRefresh} aria-label="Refresh dashboard"><RefreshCw size={17}/></Button>
      <button type="button" className="dash-theme-toggle" role="switch" aria-checked={theme === "dark"} aria-label="Switch color theme" onClick={toggleTheme}>
        <Sun size={15} aria-hidden="true"/><span className="dash-theme-track"><span className="dash-theme-knob"/></span><Moon size={15} aria-hidden="true"/>
      </button>
      <div className="dash-profile"><span className="dash-avatar" aria-hidden="true">{getInitials(currentName)}</span><span className="dash-profile-copy"><strong className="dash-profile-name block">{currentName}</strong><span className="dash-profile-role">Administrator</span></span></div>
    </div>
  </header>;
}
