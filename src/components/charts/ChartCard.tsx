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
    <section className="group relative isolate overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_2px_0_var(--border),0_10px_24px_rgba(15,23,42,0.06)] transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-[var(--accent-300)] hover:shadow-[0_3px_0_var(--border),0_18px_34px_rgba(15,23,42,0.12)] motion-reduce:transition-none sm:p-5 dark:bg-slate-900/80 dark:shadow-[0_2px_0_rgba(255,255,255,0.04),0_14px_32px_rgba(0,0,0,0.24)]">
      <div aria-hidden="true" className="absolute inset-x-5 top-0 h-px bg-[var(--accent-500)]/40" />
      <header className="relative flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            {title}
          </h2>
          {action && <div className="shrink-0">{action}</div>}
        </div>
        {headline && (
          <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">{headline}</p>
        )}
      </header>
      <div className="relative mt-4 min-w-0">{children}</div>
    </section>
  );
}