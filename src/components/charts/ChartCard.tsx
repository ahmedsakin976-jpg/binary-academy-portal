import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ChartCard({ title, headline, action, children, className }: {
  title?: string;
  headline?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("ds-card min-w-0", className)}>
      {title && (
        <header className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-[20px] font-semibold text-[var(--text-primary)]">{title}</h2>
          {action}
        </header>
      )}
      {headline && <p className="mb-4 text-[14px] text-[var(--text-secondary)]">{headline}</p>}
      {children}
    </section>
  );
}