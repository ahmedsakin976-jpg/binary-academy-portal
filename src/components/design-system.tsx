import { useEffect, useId, useRef, useState, isValidElement, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Check, ChevronDown, MoreHorizontal, X, type LucideIcon } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export function Button({ variant = "primary", loading = false, className, disabled, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean }) {
  return <button className={cn("ds-button", `ds-button-${variant}`, loading && "ds-button-loading", className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>{loading && <span className="ds-button-spinner" aria-hidden="true"/>}<span className={loading ? "invisible" : undefined}>{children}</span></button>;
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) { return <label htmlFor={htmlFor} className="mb-1.5 block text-[14px] font-medium text-[var(--text-secondary)]">{children}</label>; }
function FieldMessage({ error, helper }: { error?: string; helper?: string }) { const message = error || helper; return message ? <p className={cn("mt-1.5 flex items-center gap-1 text-[12px]", error ? "text-[var(--status-danger-text)]" : "text-[var(--text-muted)]")}>{error ? <AlertCircle className="shrink-0" size={20} strokeWidth={1.75}/> : null}{message}</p> : null; }

export function Input({ id, label, helper, error, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: string; helper?: string; error?: string }) {
  const fieldId = useId(); const inputId = id ?? fieldId;
  return <div className="w-full">{label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}<input id={inputId} className={cn("ds-input", className)} aria-invalid={!!error || undefined} aria-describedby={error || helper ? `${inputId}-message` : undefined} {...props}/>{(error || helper) && <div id={`${inputId}-message`}><FieldMessage error={error} helper={helper}/></div>}</div>;
}
export function Select({ id, label, helper, error, className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string; helper?: string; error?: string }) {
  const fieldId = useId(); const inputId = id ?? fieldId;
  return <div className="w-full">{label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}<div className="relative"><select id={inputId} className={cn("ds-input appearance-none pr-9", className)} aria-invalid={!!error || undefined} aria-describedby={error || helper ? `${inputId}-message` : undefined} {...props}>{children}</select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={20}/></div>{(error || helper) && <div id={`${inputId}-message`}><FieldMessage error={error} helper={helper}/></div>}</div>;
}
export function Textarea({ id, label, helper, error, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; helper?: string; error?: string }) {
  const fieldId = useId(); const inputId = id ?? fieldId;
  return <div className="w-full">{label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}<textarea id={inputId} className={cn("ds-input min-h-11 resize-y py-2", className)} aria-invalid={!!error || undefined} aria-describedby={error || helper ? `${inputId}-message` : undefined} {...props}/>{(error || helper) && <div id={`${inputId}-message`}><FieldMessage error={error} helper={helper}/></div>}</div>;
}
export function Checkbox({ id, label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label htmlFor={id} className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-[14px] text-[var(--text-secondary)]"><input id={id} type="checkbox" className="h-4 w-4 accent-[var(--accent-600)]" {...props}/>{label}</label>;
}
export function Toggle({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (checked: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className={cn("relative inline-flex h-11 min-w-11 items-center rounded-full p-1 transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:opacity-50", checked ? "bg-[var(--accent-600)]" : "bg-[var(--border-strong)]")}><span className={cn("h-5 w-5 rounded-full bg-[var(--surface)] transition-transform duration-150", checked && "translate-x-5")}/></button>;
}

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={cn("ds-card transform-gpu [transform-style:preserve-3d] shadow-[0_2px_0_var(--border),0_8px_20px_rgba(15,23,42,0.06)] transition-[transform,box-shadow] duration-300 ease-out hover:[transform:perspective(1200px)_translateY(-3px)_translateZ(2px)] hover:shadow-[0_3px_0_var(--border),0_16px_30px_rgba(15,23,42,0.12)] motion-reduce:transition-none dark:border-white/10 dark:bg-slate-900/80 dark:backdrop-blur-xl", className)}>
    {(title || action) && <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
      {title && <h2 className="min-w-0 flex-1 text-[20px] font-semibold leading-tight text-[var(--text-primary)]">{title}</h2>}
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </header>}
    <div className="min-w-0">{children}</div>
  </section>;
}
export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";
export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) { return <span className={`ds-badge status-${tone} dark:border dark:border-white/10`}>{children}</span>; }
export function StatCard({ label, value, helper, tone }: { label: string; value: ReactNode; helper?: string; tone?: BadgeTone }) {
  return <article className="ds-card"><p className="text-[14px] font-medium text-[var(--text-secondary)]">{label}</p><p className="tabular-nums mt-2 text-[28px] font-semibold leading-tight text-[var(--text-primary)]">{value}</p>{helper && <p className={cn("mt-2 text-[12px]", tone ? `status-${tone} inline-flex rounded-full px-2 py-1` : "text-[var(--text-muted)]")}>{helper}</p>}</article>;
}

export type ResponsiveColumn<T> = { key: keyof T & string; label: string; render?: (row: T) => ReactNode; align?: "left" | "right" };

function RowActionsMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node) && !buttonRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const closeOnScroll = () => setOpen(false);
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnKey);
    window.addEventListener("scroll", closeOnScroll, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnKey);
      window.removeEventListener("scroll", closeOnScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !buttonRef.current || !menuRef.current) return;
    const anchor = buttonRef.current.getBoundingClientRect();
    const menu = menuRef.current.getBoundingClientRect();
    const below = window.innerHeight - anchor.bottom;
    const preferredTop = below >= menu.height || anchor.top < menu.height ? anchor.bottom + 4 : anchor.top - menu.height - 4;
    setPosition({
      top: Math.max(8, Math.min(preferredTop, window.innerHeight - menu.height - 8)),
      left: Math.max(8, Math.min(anchor.right - menu.width, window.innerWidth - menu.width - 8)),
    });
  }, [open, children]);

  return <>
    <button ref={buttonRef} type="button" aria-label="Row actions" aria-expanded={open} onClick={() => setOpen(value => !value)} className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><MoreHorizontal size={20} strokeWidth={1.75}/></button>
    {open && createPortal(<div ref={menuRef} className="soft-shadow fixed z-[100] min-w-40 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2" style={{ top: position.top, left: position.left }}>{children}</div>, document.body)}
  </>;
}

export function ResponsiveList<T extends object>({ rows, columns, rowKey, primary, status, actions, empty = "No records to show." }: { rows: T[]; columns: ResponsiveColumn<T>[]; rowKey: (row: T) => string; primary: keyof T & string; status?: keyof T & string; actions?: (row: T) => ReactNode; empty?: string }) {
  const primitiveValue = (value: unknown): ReactNode => value == null ? "—" : isValidElement(value) ? value : typeof value === "string" || typeof value === "number" ? value : "—";
  const renderValue = (row: T, column: ResponsiveColumn<T>) => column.render ? column.render(row) : primitiveValue((row as Record<string, unknown>)[column.key]);
  const primaryColumn = columns.find(column => column.key === primary);
  const statusColumn = status ? columns.find(column => column.key === status) : undefined;
  if (!rows.length) return <EmptyState title={empty}/>;
  return <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]"><div className="hidden overflow-x-auto overflow-y-visible md:block"><table className="ds-table w-full border-collapse"><thead><tr>{columns.map(column => <th key={column.key} className={column.align === "right" ? "text-right" : ""}>{column.label}</th>)}{actions && <th><span className="sr-only">Actions</span></th>}</tr></thead><tbody>{rows.map(row => <tr key={rowKey(row)} className="border-t border-[var(--border)]">{columns.map(column => <td key={column.key} className={column.align === "right" ? "text-right tabular-nums" : ""}>{renderValue(row, column)}</td>)}{actions && <td className="w-14 text-right"><RowActionsMenu>{actions(row)}</RowActionsMenu></td>}</tr>)}</tbody></table></div><div className="divide-y divide-[var(--border)] md:hidden">{rows.map(row => <article key={rowKey(row)} className="p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0 text-[16px] font-medium text-[var(--text-primary)]">{primaryColumn ? renderValue(row, primaryColumn) : primitiveValue((row as Record<string, unknown>)[primary])}</div>{status && <div>{statusColumn ? renderValue(row, statusColumn) : primitiveValue((row as Record<string, unknown>)[status])}</div>}{actions && <RowActionsMenu>{actions(row)}</RowActionsMenu>}</div><dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">{columns.filter(column => column.key !== primary && column.key !== status).map(column => <div key={column.key} className="min-w-0"><dt className="text-[12px] text-[var(--text-muted)]">{column.label}</dt><dd className={cn("break-words text-[14px] text-[var(--text-secondary)]", column.align === "right" && "tabular-nums")}>{renderValue(row, column)}</dd></div>)}</dl></article>)}</div></div>;
}

export function Tabs({ value, onChange, items }: { value: string; onChange: (value: string) => void; items: { value: string; label: string }[] }) {
  return <div role="tablist" className="flex gap-5 border-b border-[var(--border)]">{items.map(item => <button key={item.value} type="button" role="tab" aria-selected={value === item.value} onClick={() => onChange(item.value)} className={cn("min-h-11 border-b-2 px-1 text-[14px] font-medium transition-colors", value === item.value ? "border-[var(--accent-600)] text-[var(--accent-700)]" : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]")}>{item.label}</button>)}</div>;
}
export function SegmentedControl({ value, onChange, items }: { value: string; onChange: (value: string) => void; items: { value: string; label: string }[] }) {
  return <div role="group" className="inline-flex rounded-lg bg-[var(--surface-subtle)] p-1">{items.map(item => <button key={item.value} type="button" aria-pressed={value === item.value} onClick={() => onChange(item.value)} className={cn("min-h-9 rounded-md px-3 text-[14px] font-medium", value === item.value ? "bg-[var(--surface)] text-[var(--text-primary)] soft-shadow" : "text-[var(--text-secondary)]")}>{item.label}</button>)}</div>;
}
export function EmptyState({ title, help, action, icon: Icon = AlertCircle }: { title: string; help?: string; action?: ReactNode; icon?: LucideIcon }) {
  return <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center"><Icon size={20} strokeWidth={1.75} className="text-[var(--text-muted)]"/><p className="text-[14px] font-medium text-[var(--text-primary)]">{title}</p>{help && <p className="text-[12px] text-[var(--text-secondary)]">{help}</p>}{action}</div>;
}
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) { return <div role="status" aria-live="polite" className={cn("loading-skeleton rounded-lg", className)} style={style}><span className="sr-only">Loading</span></div>; }
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-[28px] font-semibold leading-tight text-[var(--text-primary)]">{title}</h1>{subtitle && <p lang="bn" className="mt-1 text-[14px] text-[var(--text-muted)]">{subtitle}</p>}</div>{actions && <div className="flex items-center gap-2 max-sm:w-full max-sm:[&>*]:flex-1 max-sm:[&>*:not(:first-child)]:hidden">{actions}</div>}</header>;
}
export function Modal({ open, onOpenChange, title, description, children, footer, fullScreen = false }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; fullScreen?: boolean }) {
  return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}><DialogPrimitive.Portal><DialogPrimitive.Overlay className="app-modal-overlay fixed inset-0 z-50"/><DialogPrimitive.Content className={cn("app-modal-content fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2", fullScreen && "app-modal-full")}><header className="flex items-start justify-between gap-4"><div><DialogPrimitive.Title className="text-[20px] font-semibold text-[var(--text-primary)]">{title}</DialogPrimitive.Title>{description && <DialogPrimitive.Description className="mt-1 text-[14px] text-[var(--text-secondary)]">{description}</DialogPrimitive.Description>}</div><DialogPrimitive.Close aria-label="Close dialog" className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><X size={20} strokeWidth={1.75}/></DialogPrimitive.Close></header><div className="py-2">{children}</div>{footer && <footer className="sticky bottom-0 mt-3 flex flex-col-reverse gap-2 border-t border-[var(--border)] bg-[var(--surface)] pt-3 sm:flex-row sm:justify-end">{footer}</footer>}</DialogPrimitive.Content></DialogPrimitive.Portal></DialogPrimitive.Root>;
}
export function ConfirmDialog({ open, onOpenChange, title, description, onConfirm, loading = false, children, confirmVariant = "danger", confirmLabel = "Confirm" }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; onConfirm: () => void; loading?: boolean; children?: ReactNode; confirmVariant?: "primary" | "danger"; confirmLabel?: string }) {
  return <Modal open={open} onOpenChange={onOpenChange} title={title} description={description} footer={<><Button variant="secondary" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button><Button variant="primary" className={confirmVariant === "danger" ? "!bg-[var(--status-danger-text)] hover:!bg-[var(--status-danger-text)]" : undefined} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>{children}</Modal>;
}
export function ToastMessage({ tone = "neutral", title, message }: { tone?: BadgeTone; title: string; message?: string }) { const Icon = tone === "success" ? Check : AlertCircle; return <div role="status" className="soft-shadow flex max-w-sm items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><span className={`rounded-full p-1.5 status-${tone}`}><Icon size={16} strokeWidth={1.75}/></span><div><p className="text-[14px] font-medium text-[var(--text-primary)]">{title}</p>{message && <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{message}</p>}</div></div>; }

export function FormSubmit({ busy, children }: { busy: boolean; children: ReactNode }) { return <Button type="submit" loading={busy} className="w-full">{children}</Button>; }
