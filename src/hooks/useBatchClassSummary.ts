import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type BatchClassSummary = { batch_id: string; batch_name: string; branch: "muktarpara" | "satpai" | "online" | null; is_active: boolean; total_classes: number; classes_in_month: number; first_class: string | null; last_class: string | null; days_since_last: number | null; avg_attendance_percent: number | null };

export function useBatchClassSummary() {
  const [byBatchId, setByBatchId] = useState<Record<string, BatchClassSummary>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    setLoading(true); setError("");
    const { data, error: rpcError } = await supabase.rpc("batch_classes_summary", { p_branch: null, p_month: null, p_include_inactive: true });
    if (rpcError) { setError(rpcError.message); setLoading(false); return; }
    setByBatchId(Object.fromEntries(((data ?? []) as BatchClassSummary[]).map(row => [row.batch_id, row])));
    setLoading(false);
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { byBatchId, loading, error, retry: reload };
}

export function formatBatchDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(`${value.slice(0, 10)}T00:00:00+06:00`));
}

export type BatchClassDay = { class_date: string; marked: number; present: number; late: number; absent: number; excused: number; attendance_percent: number | null };
export type BatchWeek = { week_start: string; classes: number };
