import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { AlertCircle, Check, Star, X } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader, Skeleton } from "@/components/design-system";
import { QuizLockZone } from "@/components/quiz/QuizLockZone";
import { supabase } from "@/lib/supabase";

type LeaderboardRow = { place: number; student_name: string; score: number; time_seconds: number; is_me: boolean };
type ReviewItem = { question: string; option_a: string; option_b: string; option_c: string; option_d: string; selected: "a" | "b" | "c" | "d" | null; marks: number; marks_awarded: number; time_taken: number; seconds: number; is_bonus: boolean; correct: "a" | "b" | "c" | "d" | null; explanation: string | null };
type Review = { score: number; total_marks: number; answers_revealed: boolean; penalty: number; penalty_reason: string | null; items: ReviewItem[]; closed?: boolean; status?: string; closes_at?: string };

export default function StudentQuizResult() {
  const { quizId } = useParams();
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [studentCode] = useState(() => sessionStorage.getItem("active-student-code") ?? "");
  const [reviewNow, setReviewNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!quizId) return;
    let active = true;
    Promise.all([
      supabase.rpc("quiz_leaderboard", { p_quiz_id: quizId }),
      supabase.rpc("quiz_my_review", { p_quiz_id: quizId }),
    ]).then(([boardResult, reviewResult]) => {
      if (!active) return;
      if (boardResult.error || reviewResult.error) setError(boardResult.error?.message ?? reviewResult.error?.message ?? "Could not load quiz results.");
      else { setLeaderboard((boardResult.data ?? []) as LeaderboardRow[]); setReview(reviewResult.data as Review); }
      setLoading(false);
    });
    return () => { active = false; };
  }, [quizId]);

  useEffect(() => {
    if (!review?.closes_at) return;
    const delay = new Date(review.closes_at).getTime() - Date.now();
    if (delay <= 0) { setReviewNow(Date.now()); return; }
    const timer = window.setTimeout(() => setReviewNow(Date.now()), delay + 20);
    return () => window.clearTimeout(timer);
  }, [review?.closes_at]);

  const bonusItems = review?.items.filter(item => item.is_bonus) ?? [];
  const bonusAwarded = bonusItems.reduce((total, item) => total + item.marks_awarded, 0);
  const bonusAvailable = bonusItems.reduce((total, item) => total + item.marks, 0);
  if (!quizId) return <Navigate to="/student/quizzes" replace/>;

  return <div className="student-theme mx-auto max-w-4xl space-y-5 px-4 py-5 md:px-6 md:py-8">
    <PageHeader title="Quiz result"/>
    {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={18}/>{error}</p>}
    {loading ? <div className="space-y-3"><Skeleton className="h-28 w-full"/><Skeleton className="h-48 w-full"/></div> : review && <QuizLockZone enabled={review.closed !== true && review.status !== "closed" && !review.answers_revealed && (!review.closes_at || reviewNow < new Date(review.closes_at).getTime())} studentCode={studentCode}>
      <>
        {bonusItems.length > 0 && <Card className="border-2 border-[#D97706] bg-[#FFFBEB]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-bold text-[#92400E]"><Star size={19} fill="currentColor" aria-hidden="true"/>Bonus earned: {bonusAwarded} of {bonusAvailable} marks</p>
            {bonusAwarded === bonusAvailable && <Badge tone="warning">Bonus cracked!</Badge>}
          </div>
        </Card>}
        <Card title="Your score"><p className="text-[28px] font-semibold tabular-nums">Score {review.score} / {review.total_marks}</p></Card>
        {review.penalty > 0 && <p role="status" className="rounded-lg border border-[var(--status-warning-text)]/20 bg-[var(--status-warning-bg)] p-3 text-[14px] text-[var(--status-warning-text)]">Teacher adjustment: -{review.penalty} marks. Reason: {review.penalty_reason || "—"}</p>}
        <Card title="Leaderboard">{leaderboard.length ? <ol className="space-y-2">{leaderboard.map((row, index) => <li key={`${row.place}-${index}`} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] p-3 ${row.is_me ? "bg-[var(--accent-50)]" : ""}`}><span className="flex items-center gap-2"><strong>{row.place}.</strong>{row.student_name}{row.is_me && <Badge tone="info">You</Badge>}</span><span className="text-[14px] tabular-nums">{row.score} · {row.time_seconds}s</span></li>)}</ol> : <EmptyState title="No leaderboard entries"/>}</Card>
        <Card title="Review answers">
          {!review.answers_revealed && <p className="mb-4 text-[14px] text-[var(--text-secondary)]">Correct answers will be shown after the quiz closes.</p>}
          {review.items.map((item, index) => <article key={`${index}-${item.question}`} className={item.is_bonus ? "bonus-review-item" : "border-b border-[var(--border)] py-4 last:border-0"}>
            {item.is_bonus && <div className="mb-2"><span aria-label={`Bonus question, ${item.marks} marks`} className="inline-flex items-center gap-1.5 rounded-full bg-[#B45309] px-2.5 py-1 text-xs font-bold tracking-[0.12em] text-white"><Star size={13} fill="currentColor" aria-hidden="true"/>BONUS</span></div>}
            <h2 className="flex flex-wrap items-center gap-2 font-medium">{index + 1}. {item.question}</h2>
            <p className="mt-2 text-[14px] text-[var(--text-secondary)]">Your answer: {item.selected ? `${item.selected.toUpperCase()}. ${item[`option_${item.selected}` as "option_a" | "option_b" | "option_c" | "option_d"]}` : "Skipped"}</p>
            <p className="mt-1 flex items-center gap-1 text-[14px]">{item.marks_awarded > 0 ? <Check size={16} className="text-[var(--status-success-text)]"/> : <X size={16} className="text-[var(--status-danger-text)]"/>}Marks earned: {item.marks_awarded} / {item.marks}</p>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Answered in {item.time_taken} s of {item.seconds} s</p>
            {review.answers_revealed && item.correct && <><p className="mt-1 text-[14px] text-[var(--status-success-text)]">Correct answer: {item.correct.toUpperCase()}. {item[`option_${item.correct}` as "option_a" | "option_b" | "option_c" | "option_d"]}</p>{item.explanation && <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{item.explanation}</p>}</>}
          </article>)}
        </Card>
      </>
    </QuizLockZone>}
  </div>;
}
