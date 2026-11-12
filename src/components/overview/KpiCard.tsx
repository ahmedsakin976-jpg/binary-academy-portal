import { Link } from "react-router-dom";
import { Sparkline } from "@/components/charts";

type KpiCardProps = {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  change?: string;
  changePositive?: boolean;
  sparklineData?: { value: number; label?: string }[];
  sparklineColor?: string;
  href?: string;
  children?: React.ReactNode;
};

export function KpiCard({
  title,
  value,
  icon,
  iconBg,
  iconColor,
  change,
  changePositive,
  sparklineData,
  sparklineColor = "var(--accent-600)",
  href,
  children,
}: KpiCardProps) {
  const content = (
    <article className="group relative rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 hover:border-[var(--border-strong)] transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`rounded-lg p-2 ${iconBg}`}>
            <span className={`text-[20px] ${iconColor}`}>{icon}</span>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">{title}</p>
            <p className="mt-1 text-[24px] font-semibold tabular-nums text-[var(--text-primary)] sm:text-[28px]">{value}</p>
          </div>
        </div>
        {href && (
          <Link
            to={href}
            className="shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity text-[12px] font-medium text-[var(--accent-700)] hover:underline"
          >
            View details →
          </Link>
        )}
      </div>
      {sparklineData && sparklineData.length > 0 && (
        <div className="mt-3 h-10 w-full">
          <Sparkline data={sparklineData} color={sparklineColor} height={32} />
        </div>
      )}
      {change && (
        <p className={`mt-2 text-[11px] font-bold ${changePositive ? "text-[var(--status-success-text)]" : "text-[var(--text-muted)]"}`}>
          {change}
        </p>
      )}
      {children}
    </article>
  );

  if (href) {
    return <Link to={href} className="block">{content}</Link>;
  }
  return content;
}