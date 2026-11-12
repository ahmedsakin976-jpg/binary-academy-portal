import { Link } from "react-router-dom";
import { Calendar, Clock, Phone, MessageSquare, Users, AlertCircle, CreditCard } from "lucide-react";

type TodayData = {
  date: string;
  sessions_today: {
    batch_id: string;
    batch: string;
    branch: string;
    title: string;
    starts_at: string;
    platform: string;
    attendance_marked: boolean;
  }[];
  open_quizzes: {
    title: string;
    batch: string;
    closes_at: string;
    taken: number;
    eligible: number;
  }[];
  followups: { overdue: number; today: number; next7: number };
};

type TopDuesRow = {
  student_id: string;
  name: string;
  phone: string;
  guardian_phone: string;
  course: string;
  batch: string;
  branch: string;
  due: number;
  overdue_amount: number;
  days_since: number;
};

type RecentActivityRow = {
  type: string;
  who: string;
  amount: number | null;
  at: string;
};

function formatDateDhaka(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" });
}

function formatTimeDhaka(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeTime(iso: string) {
  const d = new Date(iso).getTime();
  const diff = Date.now() - d;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(diff / 3600000);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(diff / 86400000);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

function formatMoney(value: number) {
  return `৳ ${Math.round(Number(value || 0)).toLocaleString("en-US")}`;
}

export function DailyOperations({
  today,
  topDues,
  recentActivity,
}: {
  today: TodayData | null;
  topDues: TopDuesRow[];
  recentActivity: RecentActivityRow[];
}) {
  const now = new Date();

  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="bg-[var(--surface-subtle)]/50 p-4 sm:p-5 border-b border-[var(--border)] flex items-center justify-between">
          <div>
            <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Today</h2>
            <p className="text-[12px] text-[var(--text-muted)] mt-1">Classes and attendance status, open quizzes</p>
          </div>
          <Link
            to="/admin/attendance"
            className="h-9 w-9 bg-[var(--surface)] border border-[var(--border)] rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--accent-700)] transition-colors"
          >
            <Calendar size={18} strokeWidth={2.5} />
          </Link>
        </div>
        <div className="p-4 sm:p-5 space-y-4">
          {today ? (
            <>
              <div>
                <h3 className="text-[14px] font-medium text-[var(--text-secondary)] mb-2">Classes Today</h3>
                <div className="space-y-2">
                  {today.sessions_today.map((session) => (
                    <div
                      key={session.batch_id}
                      className="flex items-center justify-between p-3 rounded-lg bg-[var(--surface-subtle)]/50 hover:bg-[var(--accent-50)] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-[var(--accent-50)] text-[var(--accent-700)] flex items-center justify-center">
                          <Calendar size={16} strokeWidth={2.5} />
                        </div>
                        <div>
                          <p className="text-[14px] font-medium text-[var(--text-primary)]">{session.title}</p>
                          <p className="text-[12px] text-[var(--text-muted)]">
                            {session.batch} · {formatTimeDhaka(session.starts_at)} · {session.platform}
                          </p>
                        </div>
                      </div>
                      <div className="text-[12px] font-medium">
                        {session.attendance_marked ? (
                          <span className="text-[var(--status-success-text)]">✓ Marked</span>
                        ) : (
                          <span className="text-[var(--status-warning-text)]">⏳ Pending</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-[14px] font-medium text-[var(--text-secondary)] mb-2">Open Quizzes</h3>
                <div className="space-y-2">
                  {today.open_quizzes.map((quiz) => {
                    const closesIn = new Date(quiz.closes_at).getTime() - now.getTime();
                    const closesInHours = Math.floor(closesIn / (1000 * 60 * 60));
                    return (
                      <div
                        key={quiz.title}
                        className="flex items-center justify-between p-3 rounded-lg bg-[var(--surface-subtle)]/50 hover:bg-[var(--accent-50)] transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-[var(--status-info-bg)] text-[var(--status-info-text)] flex items-center justify-center">
                            <Clock size={16} strokeWidth={2.5} />
                          </div>
                          <div>
                            <p className="text-[14px] font-medium text-[var(--text-primary)]">{quiz.title}</p>
                            <p className="text-[12px] text-[var(--text-muted)]">
                              {quiz.batch} · Closes in {closesInHours > 0 ? `${closesInHours}h` : "soon"}
                            </p>
                          </div>
                        </div>
                        <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                          {quiz.taken}/{quiz.eligible} taken
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="py-8 text-center">
              <p className="text-[14px] text-[var(--text-muted)]">No data available for today</p>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="bg-[var(--surface-subtle)]/50 p-4 sm:p-5 border-b border-[var(--border)] flex items-center justify-between">
          <div>
            <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Top Dues</h2>
            <p className="text-[12px] text-[var(--text-muted)] mt-1">Highest outstanding balances</p>
          </div>
          <Link
            to="/admin/dues"
            className="h-9 w-9 bg-[var(--surface)] border border-[var(--border)] rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--accent-700)] transition-colors"
          >
            <AlertCircle size={18} strokeWidth={2.5} />
          </Link>
        </div>
        <div className="p-4 sm:p-5">
          {topDues.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-[14px] text-[var(--text-muted)]">All clear - no dues to show</p>
            </div>
          ) : (
            <div className="space-y-3">
              {topDues.map((row) => (
                <div
                  key={row.student_id}
                  className="group flex items-center justify-between gap-3 p-3 rounded-lg bg-[var(--surface-subtle)]/50 hover:bg-[var(--status-danger-bg)]/30 transition-all"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/admin/students?student=${encodeURIComponent(row.student_id)}`}
                      className="text-[14px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-700)] truncate block"
                    >
                      {row.name}
                    </Link>
                    <p className="text-[12px] text-[var(--text-muted)] mt-0.5 truncate">
                      {row.course} · {row.batch}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-[14px] font-bold text-[var(--status-danger-text)] tabular-nums">
                        {formatMoney(row.due)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">{row.days_since} days old</p>
                    </div>
                    <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <a
                        href={`tel:${row.guardian_phone || row.phone}`}
                        className="h-8 w-8 bg-[var(--surface)] hover:bg-[var(--accent-50)] text-[var(--text-secondary)] hover:text-[var(--accent-700)] rounded-lg flex items-center justify-center transition-colors"
                        title="Call"
                      >
                        <Phone size={14} strokeWidth={2.5} />
                      </a>
                      <a
                        href={`https://wa.me/88${(row.phone || "").replace(/\D/g, "")}?text=Reminder`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 w-8 bg-[var(--surface)] hover:bg-[var(--status-success-bg)] text-[var(--text-secondary)] hover:text-[var(--status-success-text)] rounded-lg flex items-center justify-center transition-colors"
                        title="WhatsApp"
                      >
                        <MessageSquare size={14} strokeWidth={2.5} />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden lg:col-span-2">
        <div className="bg-[var(--surface-subtle)]/50 p-4 sm:p-5 border-b border-[var(--border)]">
          <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Recent Activity</h2>
          <p className="text-[12px] text-[var(--text-muted)] mt-1">Live feed</p>
        </div>
        <div className="p-4 sm:p-5">
          {recentActivity.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-[14px] text-[var(--text-muted)]">Quiet right now - activity will appear here</p>
            </div>
          ) : (
            <div className="space-y-4">
              {recentActivity.slice(0, 5).map((item) => (
                <div key={`${item.type}-${item.at}`} className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 h-9 w-9 shrink-0 rounded-full flex items-center justify-center border-2 border-white shadow-sm
                    ${item.type.includes("payment") ? "bg-[var(--status-success-bg)] text-[var(--status-success-text)]" : ""}
                    ${item.type.includes("pending") ? "bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]" : ""}
                    ${item.type.includes("inquiry") ? "bg-[var(--status-info-bg)] text-[var(--status-info-text)]" : ""}
                    ${item.type.includes("student") ? "bg-[var(--status-neutral-bg)] text-[var(--status-neutral-text)]" : ""}
                  `}
                  >
                    {item.type.includes("payment") ? (
                      <CreditCard size={16} strokeWidth={2.5} />
                    ) : item.type.includes("inquiry") ? (
                      <Users size={16} strokeWidth={2.5} />
                    ) : (
                      <AlertCircle size={16} strokeWidth={2.5} />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-[14px] font-medium text-[var(--text-primary)] leading-tight">
                      {item.type === "payment_approved" && `Payment of ${formatMoney(item.amount ?? 0)} approved for ${item.who}`}
                      {item.type === "payment_pending" && `Payment of ${formatMoney(item.amount ?? 0)} submitted by ${item.who}`}
                      {item.type === "inquiry" && `New application from ${item.who}`}
                      {item.type === "student_added" && `Student added: ${item.who}`}
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)] mt-1">{relativeTime(item.at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}