export function DashboardPillBar({ value, max, color, ariaLabel, decorative = false }: { value: number; max: number; color: string; ariaLabel: string; decorative?: boolean }) {
  const width = max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0;
  return <div className="dash-pill-track" role={decorative ? undefined : "img"} aria-label={decorative ? undefined : ariaLabel} aria-hidden={decorative}><span style={{ width: `${width}%`, background: color }}/></div>;
}
