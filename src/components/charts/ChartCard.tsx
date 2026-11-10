import { cn } from "@/lib/utils";

export function ChartCard({
  title,
  headline,
  action,
  children,
}: {
  title: string;
  headline?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <header className="flex flex-col gap-2">
        <h2 className="text-[14px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
          {title}
        </h2>
        {headline && (
          <p className="text-[12px] text-[var(--text-muted)]">{headline}</p>
        )}
      </header>
      {action && (
        <div className="mt-3 flex items-center justify-end gap-2">{action}</div>
      )}
      {children}
    </section>
  );
}