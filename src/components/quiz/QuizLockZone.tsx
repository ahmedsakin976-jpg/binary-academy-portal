import { useEffect, useRef, type ReactNode } from "react";
import { QuizWatermark } from "@/components/quiz/QuizWatermark";

// This client-side lock is a deterrent only; it cannot prevent screenshots or determined copying.
export function useQuizLock(ref: { current: HTMLDivElement | null }, enabled: boolean) {
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const block = (event: Event) => event.preventDefault();
    const blockClipboard = (event: ClipboardEvent) => {
      event.preventDefault();
      event.clipboardData?.setData("text/plain", "Copying is disabled during quizzes");
    };
    const blockShortcuts = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (["c", "x", "a", "p", "s"].includes(event.key.toLowerCase())) event.preventDefault();
    };
    element.addEventListener("copy", blockClipboard);
    element.addEventListener("cut", blockClipboard);
    element.addEventListener("contextmenu", block);
    element.addEventListener("dragstart", block);
    element.addEventListener("selectstart", block);
    element.addEventListener("keydown", blockShortcuts);
    return () => {
      element.removeEventListener("copy", blockClipboard);
      element.removeEventListener("cut", blockClipboard);
      element.removeEventListener("contextmenu", block);
      element.removeEventListener("dragstart", block);
      element.removeEventListener("selectstart", block);
      element.removeEventListener("keydown", blockShortcuts);
    };
  }, [enabled, ref]);
}

export function QuizLockZone({ enabled, studentCode, children }: { enabled: boolean; studentCode: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useQuizLock(ref, enabled);
  return <div ref={ref} className={enabled ? "quiz-lock quiz-lock--print relative" : "relative"} translate={enabled ? "no" : undefined} data-quiz-lock={enabled ? "enabled" : "disabled"}>
    {enabled && <QuizWatermark studentCode={studentCode}/>}
    <div className="quiz-lock-content relative z-10">{children}</div>
    {enabled && <p className="quiz-lock-print-message" aria-hidden="true">Printing is disabled during quizzes</p>}
  </div>;
}
