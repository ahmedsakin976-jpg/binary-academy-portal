import { Link } from "react-router-dom";
import { Activity, RefreshCw } from "lucide-react";
import { Button } from "@/components/design-system";

type Branch = "muktarpara" | "satpai" | "online";

const BRANCHES: { value: Branch | null; label: string }[] = [
  { value: null, label: "All branches" },
  { value: "muktarpara", label: "Muktarpara" },
  { value: "satpai", label: "Satpai" },
  { value: "online", label: "Online" },
];

const MONTHS: { value: string; label: string }[] = (() => {
  const now = new Date();
  const months: { value: string; label: string }[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      value: d.toISOString().slice(0, 7) + "-01",
      label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
    });
  }
  return months;
})();

function formatDateDhaka(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" });
}

function relativeTime(iso: string) {
  const d = new Date(iso).getTime();
  const diff = Date.now() - d;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(diff / 3600000);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(diff / 86400000);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

function greeting() {
  const hour = Number(
    new Date()
      .toLocaleString("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        hour12: false,
      })
      .split(":")[0]
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function OverviewHeader({
  firstName,
  branch,
  month,
  onBranchChange,
  onMonthChange,
  onRefresh,
  updatedAgo,
}: {
  firstName: string;
  branch: Branch | null;
  month: string | null;
  onBranchChange: (branch: Branch | null) => void;
  onMonthChange: (month: string | null) => void;
  onRefresh: () => void;
  updatedAgo: string;
}) {
  const now = new Date();

  return (
    <header className="flex flex-col gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-end sm:justify-between sm:p-6">
      <div>
        <h1 className="text-[24px] font-semibold leading-tight text-[var(--text-primary)] sm:text-[28px]">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-1 flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
          <Activity size={14} strokeWidth={1.75} />
          {formatDateDhaka(now.toISOString())} · Updated {updatedAgo}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          onClick={onRefresh}
          className="min-h-11 min-w-11 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
          title="Refresh"
        >
          <RefreshCw size={18} strokeWidth={1.75} />
        </Button>
        <select
          value={branch ?? ""}
          onChange={(e) => onBranchChange(e.target.value as Branch | null)}
          className="h-11 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-[14px] font-medium text-[var(--text-primary)] focus:border-[var(--accent-600)] focus:ring-[var(--accent-ring)]"
        >
          {BRANCHES.map((b) => (
            <option key={String(b.value)} value={b.value ?? ""}>
              {b.label}
            </option>
          ))}
        </select>
        <select
          value={month ?? ""}
          onChange={(e) => onMonthChange(e.target.value || null)}
          className="h-11 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-[14px] font-medium text-[var(--text-primary)] focus:border-[var(--accent-600)] focus:ring-[var(--accent-ring)]"
        >
          {MONTHS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
}