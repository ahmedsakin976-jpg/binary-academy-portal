import { ArrowRight, MessageCircle, Phone, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { DashboardCard, CardEmpty, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { formatMoney, getInitials } from "@/components/dashboard/dashboard-format";
import type { OverviewData } from "@/components/dashboard/useDashboardData";

export function TopDuesCard({ data, loading, error, retry }: { data: OverviewData | null; loading: boolean; error: string | null; retry: () => void }) {
  return (
    <DashboardCard title="Top dues" id="top-dues" className="dash-top-dues-card" action={<Link className="dash-inline-link" to="/admin/dues">View all <ArrowRight size={15}/></Link>}>
      {loading ? <CardLoading className="dash-dues-loading"/> : error ? <CardError message="Could not load dues" onRetry={retry}/> : !data?.top_dues.length ? <CardEmpty title="No dues to show" help="There are no outstanding balances in this list."/> : <div className="dash-due-list">
        {data.top_dues.map(row => {
          const tone = row.days_since >= 60 ? "red" : row.days_since >= 30 ? "amber" : "neutral";
          const phone = row.guardian_phone || row.phone || "";
          const digits = phone.replace(/\D/g, "").replace(/^880/, "").replace(/^0/, "");
          const due = Math.round(row.due).toLocaleString("en-US");
          const reminder = `Assalamu alaikum. This is a reminder from Binary Academy. ${row.name}'s fee due is ৳${due} for ${row.course}. Please pay via bKash/Nagad and submit the TrxID in the portal. Thank you.`;
          return <div key={row.student_id} className={`dash-due-row ${tone}`}>
            <span className="dash-student-initials" aria-hidden="true">{getInitials(row.name) || <UserRound size={16}/>}</span>
            <div className="dash-due-person">
              <Link className="dash-due-name" to={`/admin/students/${encodeURIComponent(row.student_id)}`}>{row.name}</Link>
              <p className="dash-due-meta">{row.course} - {row.batch}</p>
            </div>
            <div className="dash-due-balance tabular-nums"><strong>{formatMoney(row.due)}</strong><span>{row.days_since} days since last payment</span></div>
            <div className="dash-actions dash-due-actions">
              <a aria-label={`Call ${row.name}`} href={`tel:${phone}`} title={`Call ${row.name}`}><Phone size={17}/></a>
              <a aria-label={`WhatsApp ${row.name}`} href={`https://wa.me/88${digits}?text=${encodeURIComponent(reminder)}`} target="_blank" rel="noopener noreferrer" title={`WhatsApp ${row.name}`}><MessageCircle size={17}/></a>
            </div>
          </div>;
        })}
      </div>}
    </DashboardCard>
  );
}
