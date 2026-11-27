import { AlertCircle, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Button, EmptyState, Skeleton } from "@/components/design-system";

export function DashboardCard({ title, children, className = "", id, description, action }: { title: string; children: ReactNode; className?: string; id?: string; description?: string; action?: ReactNode }) {
  const headingId = `${id ?? title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className={`dash-card ${className}`}>
      <header className="dash-card-header">
        <div className="min-w-0">
          <h2 id={headingId} className="dash-card-title">{title}</h2>
          {description && <p className="dash-card-caption mt-1">{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function CardLoading({ className = "" }: { className?: string }) {
  return <div className={`dash-card-loading ${className}`} role="status" aria-label="Loading dashboard data"><Skeleton className="h-4 w-2/5"/><Skeleton className="mt-5 h-9 w-3/5"/><Skeleton className="mt-3 h-3 w-4/5"/></div>;
}

export function CardError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="dash-error" role="alert"><span className="flex items-center gap-2"><AlertCircle size={18}/>{message}</span><Button variant="ghost" onClick={() => void onRetry()} aria-label="Retry loading this card"><RefreshCw size={16}/>Retry</Button></div>;
}

export function CardEmpty({ title, help, action }: { title: string; help?: string; action?: ReactNode }) {
  return <EmptyState title={title} help={help} action={action}/>;
}
