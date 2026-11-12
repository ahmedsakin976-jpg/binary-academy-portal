import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  Clock,
  CreditCard,
  GraduationCap,
  LayoutList,
} from "lucide-react";

type AttentionChip = {
  label: string;
  count: number;
  href: string;
  tone: "amber" | "neutral" | "danger";
  icon: React.ReactNode;
};

export function AttentionChips({ chips }: { chips: AttentionChip[] }) {
  if (chips.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-[var(--status-success-bg)] px-4 py-3 text-[14px] font-medium text-[var(--status-success-text)]">
        All clear
      </div>
    );
  }

  return (
    <section className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide snap-x" role="region" aria-label="Action center">
      <div className="shrink-0 snap-start text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] mr-2 flex items-center gap-1">
        Action Center
      </div>
      {chips.map((chip, idx) => {
        const toneStyles = {
          amber: "bg-[var(--status-warning-bg)] border-[var(--status-warning-text)]/20 text-[var(--status-warning-text)] hover:bg-[var(--status-warning-bg)]/80",
          danger: "bg-[var(--status-danger-bg)] border-[var(--status-danger-text)]/20 text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]/80",
          neutral: "bg-[var(--status-neutral-bg)] border-[var(--status-neutral-text)]/20 text-[var(--status-neutral-text)] hover:bg-[var(--status-neutral-bg)]/80",
        };
        return (
          <Link
            key={idx}
            to={chip.href}
            className={`shrink-0 snap-start inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-bold transition-colors ${toneStyles[chip.tone]}`}
          >
            <span className="flex items-center">{chip.icon}</span>
            <span className="tabular-nums">{chip.count}</span>{" "}
            {chip.label}
          </Link>
        );
      })}
    </section>
  );
}