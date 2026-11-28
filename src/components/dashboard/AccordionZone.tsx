import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export function AccordionZone({ id, title, open, phone, lazyZone, onToggle, children }: { id: string; title: string; open: boolean; phone: boolean; lazyZone?: string; onToggle: () => void; children: ReactNode }) {
  const headingId = `${id}-zone-title`;
  const contentId = `${id}-zone-content`;
  return <section id={id} aria-labelledby={headingId} className="dash-zone" data-dashboard-lazy-zone={lazyZone && (!phone || open) ? lazyZone : undefined}>
    <h2 className={`dash-zone-title ${phone ? "dash-zone-accordion-title" : ""}`}>
      {phone ? <button id={headingId} className="dash-zone-accordion" type="button" aria-expanded={open} aria-controls={contentId} onClick={onToggle}>
        <span>{title}</span><ChevronDown size={18} aria-hidden="true"/>
      </button> : <span id={headingId}>{title}</span>}
    </h2>
    <div id={contentId} className="dash-zone-content" hidden={phone && !open}>
      {(!phone || open) && children}
    </div>
  </section>;
}
