import { useCallback, useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type AdmissionsRow = { month: string; label: string; students: number };

export function NewAdmissionsChart() {
  const [data, setData] = useState<AdmissionsRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const { data: res, error: rpcError } = await supabase.rpc("admin_dash_students", { p_branch: null });
      if (rpcError) throw rpcError;
      const rows = (res as { admissions?: AdmissionsRow[] })?.admissions ?? [];
      setData(rows);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="mt-4 h-[250px] w-full">
        <Skeleton className="h-full w-full rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]">
        <span className="flex items-center gap-2">
          <AlertCircle size={18} strokeWidth={1.75} />
          Could not load admissions data.
        </span>
        <Button variant="ghost" onClick={() => void load()}>
          <RefreshCw size={14} className="mr-1" />
          Retry
        </Button>
      </div>
    );
  }

  const chartData = [...data].reverse();
  const headline = data.length > 1
    ? `${data[data.length - 1]?.students ?? 0} new admissions this month, ${data[data.length - 2]?.students ?? 0} last month`
    : "No admissions recorded yet";

  return (
    <div>
      <div className="mt-4 h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="admissionsGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--accent-600)" stopOpacity={0.3} />
                <stop offset="95%" stopColor="var(--accent-600)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--text-muted)", fontWeight: "bold" }} dy={10} />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--text-muted)", fontWeight: "bold" }} dx={-10} />
            <Tooltip
              contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 25px rgba(0,0,0,0.1)", fontWeight: "bold", fontSize: "12px" }}
              formatter={(value: number) => [`${value} new students`, "Admissions"]}
            />
            <Area type="monotone" dataKey="students" stroke="var(--accent-600)" strokeWidth={3} fillOpacity={1} fill="url(#admissionsGradient)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[12px] text-[var(--text-muted)]">{headline}</p>
    </div>
  );
}