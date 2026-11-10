import { Check } from "lucide-react";

type PointsGuideProps = {
  currentLevel?: number;
  order?: "rules-first" | "levels-first";
  showRules?: boolean;
  showLevels?: boolean;
};

const levels = [
  ["Starter", 0],
  ["Explorer", 100],
  ["Learner", 250],
  ["Achiever", 500],
  ["Scholar", 850],
  ["Expert", 1300],
  ["Master", 1900],
  ["Legend", 2600],
] as const;

function Rules() {
  return (
    <section>
      <h3 className="font-semibold text-[var(--text-primary)]">How to earn points</h3>
      <ul className="mt-2 space-y-2 text-sm text-[var(--text-secondary)]">
        <li>Quiz: 10 for taking it, up to 20 for your score, 10 for a perfect score (counted after the quiz closes).</li>
        <li>Exam: 10 for sitting it, up to 30 for your score.</li>
        <li>Attendance: present 2, late 1.</li>
        <li>Perfect week: 5 for a finished week with at least 2 class days and no absence.</li>
      </ul>
    </section>
  );
}

function Levels({ currentLevel }: { currentLevel?: number }) {
  return (
    <section>
      <h3 className="font-semibold text-[var(--text-primary)]">Levels</h3>
      <ol className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {levels.map(([name, threshold], index) => {
          const number = index + 1;
          const current = number === currentLevel;
          const completed = currentLevel != null && number < currentLevel;
          return (
            <li
              key={name}
              className={`flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${current ? "border-[var(--accent-600)] bg-[var(--accent-50)] text-[var(--accent-700)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]"}`}
            >
              <span className="inline-flex items-center gap-2">
                {completed && <Check size={16} className="text-[var(--accent-700)]" />}
                {name}{current ? " · Current" : ""}
              </span>
              <span className="tabular-nums">{threshold.toLocaleString()} points</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function PointsGuide({ currentLevel, order = "rules-first", showRules = true, showLevels = true }: PointsGuideProps) {
  const rules = showRules ? <Rules /> : null;
  const ladder = showLevels ? <Levels currentLevel={currentLevel} /> : null;
  return (
    <div className="space-y-5 py-2">
      {order === "rules-first" ? <>{rules}{ladder}</> : <>{ladder}{rules}</>}
    </div>
  );
}
