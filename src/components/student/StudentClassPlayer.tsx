import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button, Modal } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Props = { session: { id: string; title: string; duration_minutes: number; recording_url: string }; studentId: string; onClose: () => void };
type Progress = { watched_seconds: number; is_completed: boolean };

export function StudentClassPlayer({ session, studentId, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const watchedSeconds = useRef(0);
  const completed = useRef(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [resumeAt, setResumeAt] = useState(0);
  const [progressError, setProgressError] = useState("");

  useEffect(() => {
    let active = true;
    const loadProgress = async () => {
      const { data, error } = await supabase.from("class_watch_progress").select("watched_seconds, is_completed").eq("student_id", studentId).eq("class_session_id", session.id).maybeSingle();
      if (!active) return;
      if (error) { setProgressError("Watch progress could not be loaded."); return; }
      if (data) {
        const progress = data as Progress;
        watchedSeconds.current = progress.watched_seconds ?? 0;
        completed.current = !!progress.is_completed;
        setResumeAt(watchedSeconds.current);
      }
    };
    void loadProgress();
    return () => { active = false; };
  }, [session.id, studentId]);

  useEffect(() => {
    if (resumeAt > 0 && videoRef.current && Number.isFinite(videoRef.current.duration)) {
      videoRef.current.currentTime = Math.min(resumeAt, videoRef.current.duration || resumeAt);
      watchedSeconds.current = videoRef.current.currentTime;
      setCurrentTime(watchedSeconds.current);
    }
  }, [resumeAt]);

  const syncProgress = useCallback(async () => {
    const seconds = Math.floor(watchedSeconds.current);
    const reachedCompletion = seconds >= session.duration_minutes * 60 * 0.9;
    const isCompleted = completed.current || reachedCompletion;
    completed.current = isCompleted;
    const { error } = await supabase.from("class_watch_progress").upsert({
      student_id: studentId,
      class_session_id: session.id,
      watched_seconds: seconds,
      is_completed: isCompleted,
      last_watched_at: new Date().toISOString(),
    }, { onConflict: "student_id,class_session_id" });
    if (error) setProgressError("Watch progress could not be saved.");
  }, [session.duration_minutes, session.id, studentId]);

  useEffect(() => {
    const interval = window.setInterval(() => { void syncProgress(); }, 15_000);
    return () => {
      window.clearInterval(interval);
      void syncProgress();
    };
  }, [syncProgress]);

  const updateTime = (video: HTMLVideoElement) => {
    watchedSeconds.current = video.currentTime;
    setCurrentTime(video.currentTime);
  };

  return <Modal open onOpenChange={open => { if (!open) onClose(); }} title={session.title} description="Class recording" fullScreen footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
    <div className="space-y-3">
      <video ref={videoRef} src={session.recording_url} controls playsInline preload="metadata" onTimeUpdate={event => updateTime(event.currentTarget)} onPause={() => void syncProgress()} onLoadedMetadata={event => { if (resumeAt > 0) event.currentTarget.currentTime = Math.min(resumeAt, event.currentTarget.duration || resumeAt); }} className="aspect-video w-full rounded-xl bg-slate-950" />
      {resumeAt > 0 && currentTime === 0 && <p className="text-sm text-[var(--text-muted)]">Resume from {Math.floor(resumeAt / 60)}:{String(Math.floor(resumeAt % 60)).padStart(2, "0")}</p>}
      {progressError && <p role="status" className="flex items-center gap-2 text-xs text-[var(--text-muted)]"><AlertCircle size={14}/>{progressError}</p>}
    </div>
  </Modal>;
}
