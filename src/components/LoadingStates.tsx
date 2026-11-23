import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Card, Skeleton } from "@/components/design-system";

export function BinaryLoader() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 400);
    return () => window.clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return <div className="binary-loader" role="status" aria-live="polite"><span className="sr-only">Loading</span><div className="binary-loader-tile" aria-hidden="true"><span>0</span><span>1</span></div><p>Binary Academy</p></div>;
}

export function RouteProgress() {
  const { pathname, search } = useLocation();
  const [active, setActive] = useState(false);
  const [complete, setComplete] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    setActive(false); setComplete(false);
    const start = window.setTimeout(() => setActive(true), 400);
    const finish = window.setTimeout(() => { setComplete(true); window.setTimeout(() => setActive(false), 240); }, 700);
    return () => { window.clearTimeout(start); window.clearTimeout(finish); };
  }, [pathname, search]);
  if (!active) return null;
  return <div className={`route-progress${complete ? " route-progress-complete" : ""}`} role="status" aria-live="polite"><span className="sr-only">Loading</span><span/></div>;
}

export function SkeletonCard({ className = "" }: { className?: string }) { return <Card className={className}><Skeleton className="h-5 w-2/3"/><Skeleton className="mt-5 h-9 w-1/2"/><Skeleton className="mt-4 h-4 w-full"/><Skeleton className="mt-2 h-4 w-4/5"/></Card>; }
export function SkeletonStat() { return <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><Skeleton className="h-4 w-2/3"/><Skeleton className="mt-3 h-8 w-1/2"/></div>; }
export function SkeletonList({ rows = 4 }: { rows?: number }) { return <div className="space-y-3" role="status" aria-live="polite"><span className="sr-only">Loading</span>{Array.from({ length: rows }, (_, index) => <div key={index} className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3" style={{ animationDelay: `${Math.min(index, 7) * 30}ms` }}><Skeleton className="h-11 w-11 shrink-0 rounded-full"/><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3"/><Skeleton className="h-3 w-1/2"/></div></div>)}</div>; }
export function SkeletonChart() { return <div className="flex h-48 items-end gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" role="status" aria-live="polite"><span className="sr-only">Loading</span>{[42, 68, 50, 82, 58, 72, 38].map((height, index) => <Skeleton key={index} className="flex-1 rounded-t-lg rounded-b-sm" style={{ height: `${height}%` }}/>)}</div>; }
export function StaggerContent({ children, index = 0 }: { children: React.ReactNode; index?: number }) { return <div className="content-enter" style={{ animationDelay: `${Math.min(index, 7) * 30}ms` }}>{children}</div>; }
export default BinaryLoader;
