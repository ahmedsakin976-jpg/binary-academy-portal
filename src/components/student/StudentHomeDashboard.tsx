import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Award, Bell, BookOpenCheck, CheckCircle2, ChevronRight, Clock3, CreditCard, Flame, FolderOpen, Info, Lightbulb, Lock, MapPin, Minus, Sparkles, Star, Target, TrendingUp, Trophy, Zap } from "lucide-react";
import { Button, EmptyState, Modal, Select, Skeleton } from "@/components/design-system";
import PointsGuide from "@/components/student/PointsGuide";
import type { Batch, BadgeItem, HomeData, HistoryRow, NextItem, Notice, RankRow, Score, SectionState } from "@/pages/StudentHome";

type Props = {
  home: SectionState<HomeData>;
  history: SectionState<HistoryRow[]>;
  leaderboard: SectionState<RankRow[]>;
  notice: SectionState<Notice | null>;
  batches: Batch[];
  activeBatchId: string;
  setBatchId: (value: string) => void;
  monthLabel: string;
  loadHome: () => void;
  loadHistory: () => void;
  loadLeaderboard: () => void;
  loadNotice: () => void;
  rulesOpen: boolean;
  setRulesOpen: (value: boolean) => void;
  showMore: boolean;
  setShowMore: (value: boolean | ((previous: boolean) => boolean)) => void;
};

const branchNames: Record<string, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const focusTips: Record<string, string> = {
  exam: "Sitting your next exam will help lift your index.",
  quiz: "Taking your next quiz will help lift your index.",
  attendance: "Attending every class this week will lift your index.",
  consistency: "A steady study routine will help lift your index.",
};
const money = (amount: number) => `৳ ${Number(amount || 0).toLocaleString("en-US")}`;
const dateDhaka = (value: string) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric" });
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("");
const shortName = (name: string) => { const parts = name.trim().split(/\s+/); return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0]; };
const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", hour: "2-digit", hour12: false }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};

function Failure({ message, retry }: { message: string; retry: () => void }) {
  return <div role="alert" className="student-failure"><span>{message}</span><Button variant="secondary" onClick={retry}>Retry</Button></div>;
}

function SkeletonBlock({ className }: { className: string }) { return <Skeleton className={className}/>; }

function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / 650);
      setShown(value * progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}

function QuizCountdown({ closesAt }: { closesAt: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);
  const seconds = Math.max(0, Math.floor((new Date(closesAt).getTime() - now) / 1000));
  if (seconds <= 0) return <>Closed</>;
  const days = Math.floor(seconds / 86400);
  if (days > 0) return <>Closes in {days} day{days === 1 ? "" : "s"}</>;
  return <>Closes in {Math.floor(seconds / 3600)} h {Math.floor((seconds % 3600) / 60)} m</>;
}

function avatarGradient(name: string) {
  const pairs = ["linear-gradient(135deg,#0F766E,#0369A1)", "linear-gradient(135deg,#4338CA,#6D28D9)", "linear-gradient(135deg,#047857,#0F766E)", "linear-gradient(135deg,#E11D48,#6D28D9)", "linear-gradient(135deg,#B45309,#E11D48)", "linear-gradient(135deg,#0369A1,#4338CA)"];
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return pairs[hash % pairs.length];
}

function SectionCard({ title, icon: Icon, accent, children, className = "" }: { title: string; icon: typeof Activity; accent: string; children: ReactNode; className?: string }) {
  return <section className={`student-card student-section-${accent} ${className}`}>
    <div className="student-section-heading"><span className={`student-icon-chip student-icon-${accent}`}><Icon size={18}/></span><h2>{title}</h2></div>
    {children}
  </section>;
}

function IndexRing({ value }: { value: number }) {
  const circumference = 2 * Math.PI * 51;
  return <div className="student-index-ring" role="img" aria-label={`Student Index: ${Number(value).toFixed(1)} out of 100`}>
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <defs><linearGradient id="student-index-stroke" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="var(--student-teal-700)"/><stop offset="52%" stopColor="var(--student-sky-700)"/><stop offset="100%" stopColor="var(--student-indigo-700)"/></linearGradient></defs>
      <circle cx="60" cy="60" r="51" fill="none" stroke="var(--student-track)" strokeWidth="8"/>
      <circle cx="60" cy="60" r="51" fill="none" stroke="url(#student-index-stroke)" strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - Math.max(0, Math.min(100, Number(value))) / 100)} transform="rotate(-90 60 60)"/>
    </svg>
    <div className="student-index-value"><strong><CountUp value={Number(value)} decimals={1}/></strong><span>out of 100</span></div>
  </div>;
}

function Sparkline({ rows }: { rows: HistoryRow[] }) {
  const values = rows.slice(-12).map(row => row.index_score == null ? null : Number(row.index_score));
  const valid = values.filter((value): value is number => value != null);
  if (valid.length < 3) return null;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const points = values.map((value, index) => value == null ? null : `${values.length < 2 ? 0 : index / (values.length - 1) * 100},${34 - (max === min ? 0.5 : (value - min) / (max - min)) * 27}`).filter((point): point is string => point !== null);
  const line = points.join(" ");
  return <svg className="student-sparkline" viewBox="0 0 100 38" preserveAspectRatio="none" role="img" aria-label="Student Index history">
    <defs><linearGradient id="student-spark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--student-sky-700)" stopOpacity=".25"/><stop offset="100%" stopColor="var(--student-sky-700)" stopOpacity="0"/></linearGradient></defs>
    <polygon points={`0,38 ${line} 100,38`} fill="url(#student-spark-fill)"/>
    <polyline points={line} fill="none" stroke="var(--student-indigo-600)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
  </svg>;
}

function NextUpCard({ item, index }: { item: NextItem; index: number }) {
  if (item.type === "quiz") {
    const upcoming = item.state === "upcoming";
    const underSixHours = !upcoming && new Date(item.closes_at).getTime() - Date.now() < 21600000;
    const opens = new Date(item.opens_at).toLocaleDateString("en-US", { timeZone: "Asia/Dhaka", weekday: "short", hour: "numeric", minute: "2-digit" });
    return <article key={`quiz-${item.quiz_id}-${index}`} className="student-next-item student-next-quiz">
      <span className="student-next-type student-next-type-quiz"><BookOpenCheck size={18}/></span>
      <div className="student-next-copy"><span className={`student-time-chip ${underSixHours ? "student-time-chip-urgent" : "student-time-chip-quiz"}`}>{upcoming ? `Opens ${opens}` : <QuizCountdown closesAt={item.closes_at}/>}</span><h3>{item.title}</h3><p>{item.batch}</p></div>
      <Link to={upcoming ? "/student/quizzes" : `/student/quizzes?quizId=${encodeURIComponent(item.quiz_id)}`} className="student-cta">{upcoming ? "View quizzes" : item.state === "in_progress" ? "Resume quiz" : "Start quiz"}<ChevronRight size={16}/></Link>
    </article>;
  }
  if (item.type === "result") return <article key={`result-${index}`} className="student-next-item student-next-result">
    <span className="student-next-type student-next-type-result"><Award size={18}/></span><div className="student-next-copy"><span className="student-time-chip student-time-chip-result">New result</span><h3>{item.title}, {Number(item.percent)}%</h3><p>{dateDhaka(item.exam_date)}</p></div><Link to="/student/results" className="student-secondary-cta">View result<ChevronRight size={16}/></Link>
  </article>;
  if (item.type === "material") return <article key={`material-${index}`} className="student-next-item student-next-material">
    <span className="student-next-type student-next-type-material"><FolderOpen size={18}/></span><div className="student-next-copy"><span className="student-time-chip student-time-chip-material">New material</span><h3>{item.title}</h3><p>{item.kind} · {item.batch}</p></div><Link to="/student/materials" className="student-secondary-cta">Open<ChevronRight size={16}/></Link>
  </article>;
  return <article key={`payment-${index}`} className="student-next-item student-next-payment">
    <span className="student-next-type student-next-type-payment"><CreditCard size={18}/></span><div className="student-next-copy"><span className="student-time-chip student-time-chip-payment">Payment needs attention</span><h3>{money(Number(item.amount))} was not accepted</h3><p>{item.note}</p></div><Link to="/student/fees" className="student-secondary-cta">Submit again<ChevronRight size={16}/></Link>
  </article>;
}

function BandBadge({ band }: { band: HomeData["index"]["band"] }) {
  const names = { strong: "Strong", on_track: "On track", needs_attention: "Needs focus" };
  return <span className={`student-band student-band-${band}`}>{names[band]}</span>;
}

function StudentHomeDashboard({ home, history, leaderboard, notice, batches, activeBatchId, setBatchId, monthLabel, loadHome, loadHistory, loadLeaderboard, loadNotice, rulesOpen, setRulesOpen, showMore, setShowMore }: Props) {
  const data = home.data;
  const student = data?.student;
  const firstBatch = data?.batches[0];
  const firstName = student?.name?.trim().split(/\s+/)[0] || "Student";
  const indexData = data?.index;
  const pointData = data?.points;
  const feeData = data?.fees;
  const scores = data?.recent_scores ?? [];
  const badges = data?.badges ?? [];
  const nextItems = data?.next_up ?? [];
  const ranks = leaderboard.data ?? [];
  const podium = ranks.filter(row => row.place <= 3);
  const ownRank = ranks.find(row => row.is_me);
  const latestBadge = badges.find(badge => badge.recent);
  const level = pointData?.level;
  const focusTip = indexData?.focus ? focusTips[indexData.focus] : "Keep learning consistently to build your index.";
  const trendLine = indexData?.trend === "up" ? `Up ${Number(indexData.trend_change ?? 0)} points in the last 30 days` : indexData?.trend === "down" ? `Down ${Math.abs(Number(indexData.trend_change ?? 0))} points in the last 30 days` : indexData?.trend === "steady" ? "Steady" : "Not enough history yet";
  const TrendIcon = indexData?.trend === "up" ? ArrowUpRight : indexData?.trend === "down" ? ArrowDownRight : Minus;
  const bandName = indexData?.band ?? "needs_attention";
  const progressScore = Math.max(0, Math.min(100, Number(indexData?.index ?? 0)));
  const quizCount = Number(data?.streaks.quizzes ?? 0);
  const attendanceStreak = Number(data?.streaks.attendance_days ?? 0);
  const badgeColors = ["violet", "indigo", "emerald", "amber", "sky"];
  const ranksGap = () => {
    if (!ownRank) return "";
    const score = Number(ownRank.avg_percent);
    if (ownRank.place === 1) {
      const next = ranks.find(row => row.place > ownRank.place);
      return next ? `You lead by ${(score - Number(next.avg_percent)).toFixed(1)} points` : "You are leading the board";
    }
    const ahead = [...ranks].filter(row => row.place < ownRank.place).sort((a, b) => b.place - a.place)[0];
    if (!ahead) return "";
    const difference = Number(ahead.avg_percent) - score;
    return difference === 0 ? `Level with #${ahead.place}` : `${difference.toFixed(1)} points behind #${ahead.place}`;
  };

  const renderProgress = () => {
    if (home.loading) return <SkeletonBlock className="h-64"/>;
    if (home.error || !indexData) return <Failure message={home.error || "Progress data unavailable."} retry={loadHome}/>;
    const indicators = [["Exams", indexData.exam, "indigo"], ["Quizzes", indexData.quiz, "violet"], ["Attendance", indexData.attendance, "emerald"], ["Consistency", indexData.consistency, "amber"]] as [string, number | null, string][];
    return <>
      <div className="student-progress-top">{indexData.enough_data ? <IndexRing value={progressScore}/> : <div className="student-getting-started"><span className="student-started-icon"><Target size={20}/></span><div><strong>Getting started</strong><p>Complete these first steps to build your Student Index.</p></div></div>}
        <div className="student-progress-summary">{indexData.enough_data && <><BandBadge band={bandName}/><p className="student-trend"><TrendIcon size={16}/>{trendLine}</p>{!history.loading && !history.error && <Sparkline rows={history.data ?? []}/>}</>}</div>
      </div>
      {indexData.enough_data ? <div className="student-indicators">{indicators.map(([label, value, color]) => <div className="student-indicator" key={label}><div><span>{label}</span><strong>{value == null ? "No data yet" : `${Number(value).toFixed(0)}%`}</strong></div>{value != null && <div className="student-indicator-track"><span className={`student-indicator-fill student-indicator-${color}`} style={{ width: `${Math.max(0, Math.min(100, Number(value)))}%` }}/></div>}</div>)}</div> : <div className="student-checklist">{[["Take your first quiz", Number(pointData?.breakdown_lifetime.quiz ?? 0)], ["Attend a class", Number(pointData?.breakdown_lifetime.attendance ?? 0)], ["Sit an exam", Number(pointData?.breakdown_lifetime.exam ?? 0)]].map(([label, value]) => <span key={String(label)} className="student-check-chip">{Number(value) > 0 ? <CheckCircle2 size={16}/> : <Target size={16}/>} {String(label)}</span>)}</div>}
      {indexData.enough_data && (history.loading ? <SkeletonBlock className="mt-4 h-12"/> : history.error ? <Failure message="Index history unavailable." retry={loadHistory}/> : null)}
      <div className="student-focus-tip"><span><Lightbulb size={18}/></span><div><p>{focusTip}</p><small>Based on {Number(indexData.exam_count)} exams, {Number(indexData.quiz_taken)} quizzes and {Number(indexData.attendance_days)} class days</small></div></div>
    </>;
  };

  const renderPoints = () => {
    if (home.loading) return <SkeletonBlock className="h-52"/>;
    if (home.error || !pointData) return <Failure message={home.error || "Points data unavailable."} retry={loadHome}/>;
    return <div className="student-points-card">
      <div className="student-points-head"><svg className="student-level-emblem" viewBox="0 0 64 64" aria-label={`Level ${Number(level?.level)}`}><defs><linearGradient id="student-level-fill" x1="0" x2="1" y1="0" y2="1"><stop stopColor="var(--student-amber-400)"/><stop offset="1" stopColor="#F97316"/></linearGradient></defs><path d="M32 3 56 17v30L32 61 8 47V17z" fill="url(#student-level-fill)"/><text x="32" y="39" fill="#451A03" textAnchor="middle" fontSize="22" fontWeight="800">{Number(level?.level)}</text></svg>
        <div className="student-level-text"><span>Level {Number(level?.level)}</span><h3>{level?.name}</h3><p><CountUp value={Number(pointData.lifetime)}/> points earned</p></div>
        <span className="student-month-points"><TrendingUp size={14}/>+{Number(pointData.this_month).toLocaleString()} this month</span>
      </div>
      <div className="student-level-meter-label"><span>Level progress</span><strong>{level?.next_at == null ? <><CountUp value={Number(pointData.lifetime)}/> points</> : <><CountUp value={Number(pointData.lifetime)}/> / {Number(level.next_at).toLocaleString()} points</>}</strong></div>
      <div className="student-level-track"><span style={{ width: `${Math.max(0, Math.min(100, Number(level?.progress_pct ?? 0)))}%` }}/></div>
      <p className="student-level-next">{level?.points_to_next == null ? "Top level reached" : `${Number(level.points_to_next).toLocaleString()} points to ${level.next_name}`}</p>
      <button type="button" onClick={() => setRulesOpen(true)} className="student-points-link"><Info size={16}/>How points work<ArrowRight size={15}/></button>
    </div>;
  };

  const renderFees = () => {
    if (home.loading) return <SkeletonBlock className="h-36"/>;
    if (home.error) return <Failure message="Course and fee details unavailable." retry={loadHome}/>;
    if (!firstBatch || !feeData) return <EmptyState title="No active enrollment yet" help="Your course and fee details will appear here when available."/>;
    const feePercent = Number(feeData.payable) > 0 ? Math.max(0, Math.min(100, Number(feeData.paid) / Number(feeData.payable) * 100)) : 0;
    const rejectedPayment = nextItems.find((item): item is Extract<NextItem, { type: "payment_rejected" }> => item.type === "payment_rejected");
    return <>
      <p className="student-fee-course">{firstBatch.course} - {branchNames[firstBatch.branch] ?? firstBatch.branch} - {firstBatch.class_time || "Schedule to be confirmed"}</p>
      <div className="student-fee-track"><span style={{ width: `${feePercent}%` }}/></div>
      <div className="student-fee-numbers"><span>{money(Number(feeData.paid))} of {money(Number(feeData.payable))} paid</span>{Number(feeData.due) > 0 ? <span>{money(Number(feeData.due))} remaining</span> : <span className="student-paid"><CheckCircle2 size={16}/>All fees paid</span>}</div>
      {Number(feeData.pending_count) > 0 && <p className="student-pending-fees">{money(Number(feeData.pending_amount))} waiting for approval</p>}
      {rejectedPayment && <div className="student-fee-rejected"><Info size={16}/><span>Payment of {money(Number(rejectedPayment.amount))} needs attention. {rejectedPayment.note}</span></div>}
      <Link to="/student/fees" className="student-fee-link">View fees<ChevronRight size={16}/></Link>
    </>;
  };

  const renderAchievements = () => {
    if (home.loading) return <SkeletonBlock className="h-64"/>;
    if (home.error) return <Failure message="Achievements unavailable." retry={loadHome}/>;
    return <>
      {(attendanceStreak > 0 || quizCount > 0) && <div className="student-streak"><span><Flame size={21}/></span><div><strong>{attendanceStreak > 0 ? `${attendanceStreak}-day attendance streak` : `${quizCount}-quiz streak`}</strong><p>{attendanceStreak > 0 && quizCount > 0 ? `Plus ${quizCount} quizzes in a row` : "Keep your learning routine going."}</p></div></div>}
      {latestBadge && <p className="student-latest-badge"><Sparkles size={15}/>{latestBadge.name}<span>{latestBadge.earned_on ? dateDhaka(latestBadge.earned_on) : "New achievement"}</span></p>}
      {badges.length ? <div className="student-badges">{badges.map((badge: BadgeItem, index) => <article key={badge.key} className="student-badge">
        <div className={`student-medallion ${badge.earned ? `student-medallion-${badgeColors[index % badgeColors.length]}` : "student-medallion-locked"}`}>{badge.earned ? <Award size={21}/> : <Lock size={19}/>}</div>
        {badge.recent && <span className="student-new-chip">New</span>}
        <h3>{badge.name}</h3><p>{badge.description}</p>
        {badge.earned ? <small>{badge.earned_on ? `Earned ${dateDhaka(badge.earned_on)}` : "Earned"}</small> : badge.progress ? <div className="student-badge-progress"><span>{Number(badge.progress.done)} of {Number(badge.progress.of)}</span><div><i style={{ width: `${Math.max(0, Math.min(100, Number(badge.progress.done) / Math.max(1, Number(badge.progress.of)) * 100))}%` }}/></div></div> : <small>Keep learning to unlock</small>}
      </article>)}</div> : <EmptyState title="No achievements yet" help="Keep learning to earn your first badge."/>}
      <div className="student-recent-scores"><h3>Recent scores</h3>{scores.length ? scores.slice(0, 3).map((score: Score, index) => <div className="student-score-row" key={`${score.title}-${index}`}><span className="student-score-icon"><BookOpenCheck size={16}/></span><div className="student-score-copy"><div><strong>{score.title}</strong><span>{dateDhaka(score.finished_on)}</span></div><div className="student-score-track"><i style={{ width: `${Math.max(0, Math.min(100, Number(score.percent)))}%` }}/></div></div><b>{Number(score.percent)}%{score.perfect && <Star size={14} fill="currentColor" aria-label="Perfect score"/>}</b>{!score.closed && <small>Final after the quiz closes</small>}</div>) : <p className="student-no-scores">Complete a quiz or exam to see recent scores.</p>}</div>
      <Link to="/student/achievements" className="student-section-link">See all achievements<ChevronRight size={16}/></Link>
    </>;
  };

  const renderBatchRank = () => home.loading ? <SkeletonBlock className="h-44"/> : home.error ? <Failure message="Batch rank needs your student profile." retry={loadHome}/> : leaderboard.loading ? <SkeletonBlock className="h-44"/> : leaderboard.error ? <Failure message={leaderboard.error} retry={loadLeaderboard}/> : ranks.length === 0 ? <EmptyState title="No quiz results yet this month"/> : <>
    <div className="student-rank-podium">{podium.map(row => {
      const medal = row.place === 1 ? "gold" : row.place === 2 ? "silver" : "bronze";
      return <article key={`${row.place}-${row.student_name}`} style={{ order: row.place === 1 ? 2 : row.place === 2 ? 1 : 3 }} className={`student-rank-person ${row.is_me ? "student-rank-own" : ""}`}>
        <div className="student-rank-avatar" style={{ background: avatarGradient(row.student_name) }}>{initials(row.student_name)}</div>
        <strong>{shortName(row.student_name)}</strong><span className={`student-place-chip student-place-${medal}`}>#{row.place}</span><b>{Number(row.avg_percent).toFixed(1)}%</b><small>{Number(row.quizzes_taken)}/{Number(row.quizzes_total)} quizzes</small>
      </article>;
    })}</div>
    {ownRank && <div className="student-own-rank"><Trophy size={17}/><p>You are #{Number(ownRank.place)} <span>· {Number(ownRank.avg_percent).toFixed(1)}% · {Number(ownRank.quizzes_taken)}/{Number(ownRank.quizzes_total)} quizzes</span></p></div>}
    {ownRank && ranksGap() && <p className="student-rank-gap">{ranksGap()}</p>}
  </>;

  const renderNext = () => {
    if (home.loading) return <SkeletonBlock className="h-36"/>;
    if (home.error) return <Failure message="Could not load your upcoming activity." retry={loadHome}/>;
    return nextItems.length === 0 ? <p className="student-all-caught"><CheckCircle2 size={19}/>You are all caught up</p> : <><div className="student-next-list">{(showMore ? nextItems : nextItems.slice(0, 3)).map((item: NextItem, index) => <NextUpCard key={`${item.type}-${index}`} item={item} index={index}/>)}</div>{nextItems.length > 3 && <Button variant="ghost" className="mt-3" onClick={() => setShowMore(value => !value)}>{showMore ? "Show less" : `Show more (${nextItems.length - 3})`}</Button>}</>;
  };

  return <main className="student-home-page">
    <div className="student-home-content">
      <header className="student-hero">
        <div className="student-hero-main"><div className="student-hero-copy"><p className="student-greeting"><Sparkles size={16}/>Student dashboard</p><h1>{greeting()}, {firstName}</h1><div className="student-identity-chips">{student?.code && <span className="student-glass-chip"><BookOpenCheck size={14}/>{student.code}</span>}{firstBatch && <span className="student-glass-chip"><MapPin size={14}/>{firstBatch.name} - {branchNames[firstBatch.branch] ?? firstBatch.branch}</span>}</div></div><div className="student-avatar">{student ? initials(student.name) : "S"}</div></div>
        <div className="student-hero-stats">{indexData?.index != null && <span><Activity size={15}/><b>Index</b>{Number(indexData.index).toFixed(1)}</span>}{level?.name && <span><Trophy size={15}/><b>Level</b>{level.name}</span>}{attendanceStreak > 0 && <span><Flame size={15}/><b>Streak</b>{attendanceStreak} days</span>}</div>
      </header>
      {home.error && <Failure message={home.error} retry={loadHome}/>}
      <div className="student-dashboard-grid">
        <div className="student-dashboard-column student-dashboard-left">
          <SectionCard title="Next up" icon={Clock3} accent="indigo">{renderNext()}</SectionCard>
          <SectionCard title="My progress" icon={Activity} accent="teal">{renderProgress()}</SectionCard>
          <SectionCard title="Achievements" icon={Award} accent="violet">{renderAchievements()}</SectionCard>
        </div>
        <div className="student-dashboard-column student-dashboard-right">
          <SectionCard title="Points and level" icon={Zap} accent="amber">{renderPoints()}</SectionCard>
          <SectionCard title="Batch rank" icon={Trophy} accent="sky">
            <div className="student-rank-head"><div><p>{monthLabel}</p><span className="student-reset-chip">Resets monthly</span></div>{batches.length > 1 && <Select label="Batch" value={activeBatchId} onChange={event => setBatchId(event.target.value)} className="student-batch-select">{batches.map(batch => <option key={batch.batch_id} value={batch.batch_id}>{batch.name}</option>)}</Select>}</div>
            {renderBatchRank()}<Link to="/student/leaderboard" className="student-section-link">Full leaderboard<ChevronRight size={16}/></Link>
          </SectionCard>
          <SectionCard title="Fees" icon={CreditCard} accent="emerald">{renderFees()}</SectionCard>
          <SectionCard title="Latest notice" icon={Bell} accent="rose">
            {notice.loading ? <SkeletonBlock className="h-28"/> : notice.error ? <Failure message={notice.error} retry={loadNotice}/> : !notice.data ? <EmptyState title="No notices yet"/> : <div className="student-notice"><span className="student-notice-chip"><Bell size={16}/>{notice.data.is_pinned ? "Pinned notice" : "Academy notice"}</span><h3>{notice.data.title}</h3><p>{notice.data.body}</p><div><time>{dateDhaka(notice.data.created_at)}</time><Link to="/student/notices" className="student-notice-link">View all notices<ChevronRight size={15}/></Link></div></div>}
          </SectionCard>
        </div>
      </div>
    </div>
    <Modal open={rulesOpen} onOpenChange={setRulesOpen} title="How points work" description="Points are recorded by the learning activity system."><PointsGuide currentLevel={level?.level}/></Modal>
  </main>;
}

export default StudentHomeDashboard;
