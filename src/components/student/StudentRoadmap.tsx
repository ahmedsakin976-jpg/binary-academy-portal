import { CheckCircle2, ChevronDown, Flag, Flame, Lock, Target } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

type RoadmapScore = { title: string; finished_on: string; perfect: boolean };
type RoadmapBadge = { key: string; name: string; earned: boolean; earned_on: string | null };
type RoadmapNext =
  | { type: "quiz"; quiz_id: string; title: string; state: "not_started" | "in_progress" | "upcoming" }
  | { type: "result"; title: string }
  | { type: "material"; title: string }
  | { type: "payment_rejected"; amount: number; note: string };

function dateLabel(date: string | null) {
  return date ? new Date(date).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric" }) : "Milestone";
}

export function StudentRoadmap({ enrolledOn, scores, badges, nextItem }: { enrolledOn?: string; scores: RoadmapScore[]; badges: RoadmapBadge[]; nextItem?: RoadmapNext }) {
  const [expanded, setExpanded] = useState(false);
  const completed = [
    ...scores.map(score => ({ title: score.title, date: score.finished_on, detail: "Quiz completed", icon: CheckCircle2, accent: "emerald" as const })),
    ...badges.filter(badge => badge.earned).map(badge => ({ title: badge.name, date: badge.earned_on, detail: "Achievement unlocked", icon: Flame, accent: "teal" as const })),
  ].sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime()).slice(0, 4);

  const currentTitle = nextItem?.type === "quiz" ? nextItem.title : nextItem?.type === "result" ? `Review ${nextItem.title}` : nextItem?.type === "material" ? `Study ${nextItem.title}` : "Continue your learning journey";
  const currentHref = nextItem?.type === "quiz" && nextItem.state !== "upcoming" ? `/student/quizzes/${nextItem.quiz_id}` : nextItem?.type === "quiz" ? "/student/quizzes" : nextItem?.type === "result" ? "/student/results" : nextItem?.type === "material" ? "/student/materials" : "/student/quizzes";

  return <section className="rounded-[2.5rem] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-900 sm:p-8">
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)} className="flex min-h-12 w-full items-center justify-between gap-4 text-left">
      <span><span className="block text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">Your journey</span><span className="mt-1 block text-xl font-black text-slate-900 dark:text-white">Learning Roadmap</span><span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">Every milestone brings you closer to your goals.</span></span>
      <ChevronDown size={20} className={`shrink-0 text-slate-500 transition-transform dark:text-slate-300 ${expanded ? "rotate-180" : ""}`}/>
    </button>
    {expanded && <div className="relative mt-6 space-y-4 before:absolute before:bottom-8 before:left-[19px] before:top-8 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-700">
      <article className="relative flex gap-4 rounded-2xl p-3 transition-transform hover:-translate-y-1"><span className="z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 text-indigo-600 ring-4 ring-white dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-slate-900"><Flag size={18}/></span><div className="min-w-0 py-0.5"><p className="font-bold text-slate-900 dark:text-white">Joined Binary Academy</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{dateLabel(enrolledOn)}</p></div></article>
      {completed.map((item, index) => { const Icon = item.icon; return <article key={`${item.title}-${item.date}-${index}`} className="relative flex gap-4 rounded-2xl p-3 transition-transform hover:-translate-y-1"><span className="z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-white dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-slate-900"><Icon size={18}/></span><div className="min-w-0 flex-1"><p className="font-bold text-slate-900 dark:text-white">{item.title}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.detail} · {dateLabel(item.date)}</p></div></article>; })}
      <Link to={currentHref} className="relative flex gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-3 ring-4 ring-blue-500/10 shadow-[0_0_15px_rgba(59,130,246,0.22)] transition-transform hover:-translate-y-1 dark:border-blue-500/30 dark:bg-blue-500/10 dark:ring-blue-500/20"><span className="z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-600 ring-4 ring-white dark:bg-blue-500/20 dark:text-blue-300 dark:ring-slate-900"><Target size={18}/></span><div className="min-w-0 py-0.5"><p className="text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-blue-300">You are here</p><p className="mt-0.5 font-bold text-slate-900 dark:text-white">{currentTitle}</p><p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Your next step is ready</p></div></Link>
      {["Upcoming Chapter Exam", "New learning milestone"].map(label => <article key={label} className="relative flex gap-4 rounded-2xl p-3 opacity-60 grayscale"><span className="z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 ring-4 ring-white dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-900"><Lock size={17}/></span><div className="min-w-0 py-0.5"><p className="font-bold text-slate-700 dark:text-slate-300">{label}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Keep progressing to unlock</p></div></article>)}
    </div>}
  </section>;
}

export default StudentRoadmap;
