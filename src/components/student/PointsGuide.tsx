import { Check, Lock, Trophy, FileText, Target, Clock, CalendarDays, Star } from "lucide-react";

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
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <Star size={18} fill="currentColor" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">How to earn points</h3>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-500">
            <FileText size={20} />
          </div>
          <div>
            <p className="font-bold text-slate-700">Quiz</p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-500">
              <span className="font-bold text-slate-700">10 pts</span> for taking it, up to <span className="font-bold text-slate-700">20 pts</span> for score, <span className="font-bold text-slate-700">+10 pts</span> perfect score.
            </p>
          </div>
        </div>
        
        <div className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-50 text-purple-500">
            <Target size={20} />
          </div>
          <div>
            <p className="font-bold text-slate-700">Exam</p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-500">
              <span className="font-bold text-slate-700">10 pts</span> for sitting it, up to <span className="font-bold text-slate-700">30 pts</span> for your score.
            </p>
          </div>
        </div>
        
        <div className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-500">
            <Clock size={20} />
          </div>
          <div>
            <p className="font-bold text-slate-700">Attendance</p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-500">
              <span className="font-bold text-slate-700">2 pts</span> for being present, <span className="font-bold text-slate-700">1 pt</span> if late.
            </p>
          </div>
        </div>
        
        <div className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-500">
            <CalendarDays size={20} />
          </div>
          <div>
            <p className="font-bold text-slate-700">Perfect Week</p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-500">
              <span className="font-bold text-slate-700">5 pts</span> for a finished week (at least 2 class days, no absences).
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Levels({ currentLevel }: { currentLevel?: number }) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-100 text-teal-600">
          <Trophy size={18} />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Level Progression</h3>
      </div>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {levels.map(([name, threshold], index) => {
          const number = index + 1;
          const current = number === currentLevel;
          const completed = currentLevel != null && number < currentLevel;

          let cardStyle = "border-slate-100 bg-white hover:border-slate-200";
          let icon = <Lock size={14} className="text-slate-300" />;
          let titleStyle = "text-slate-500 font-medium";
          let pointStyle = "text-slate-400";

          if (completed) {
            cardStyle = "border-emerald-200 bg-[#f4fbf0]";
            icon = <Check size={16} className="text-emerald-500" />;
            titleStyle = "text-emerald-700 font-bold";
            pointStyle = "text-emerald-600";
          } else if (current) {
            cardStyle = "border-[#a3e635] bg-white ring-2 ring-[#a3e635]/50 shadow-md scale-[1.02] z-10";
            icon = <div className="h-2.5 w-2.5 rounded-full bg-[#a3e635] shadow-[0_0_8px_#a3e635] animate-pulse" />;
            titleStyle = "text-slate-900 font-black";
            pointStyle = "text-slate-900 font-bold";
          }

          return (
            <li
              key={name}
              className={`flex min-h-[3.5rem] items-center justify-between gap-3 rounded-2xl border p-4 transition-all ${cardStyle}`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white shadow-sm border border-slate-100">
                  {icon}
                </div>
                <div className="flex flex-col">
                  <span className={titleStyle}>
                    {name} 
                    {current && <span className="ml-2 rounded-full bg-[#a3e635] px-2 py-0.5 text-[9px] font-black text-black uppercase tracking-widest">Current</span>}
                  </span>
                </div>
              </div>
              <span className={`text-sm tabular-nums tracking-tight ${pointStyle}`}>{threshold.toLocaleString()} pts</span>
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
    <div className="space-y-10 py-4">
      {order === "rules-first" ? (
        <>
          {rules}
          {ladder}
        </>
      ) : (
        <>
          {ladder}
          {rules}
        </>
      )}
    </div>
  );
}