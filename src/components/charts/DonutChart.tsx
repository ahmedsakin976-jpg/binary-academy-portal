import { useEffect, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/lib/utils";

export function DonutChart({
  data,
  centreLabel,
  centreSublabel,
  ariaLabel = "Donut chart",
}: {
  data: { name: string; value: number; color?: string }[];
  centreLabel?: string;
  centreSublabel?: string;
  ariaLabel?: string;
}) {
  const [reduceMotion, setReduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const centreColor = data[0]?.color || "var(--accent-600)";

  return (
    <div className="relative h-full w-full" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart compact margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <Pie isAnimationActive={!reduceMotion}
            data={data}
            dataKey="value"
            innerRadius="70%"
            outerRadius="100%"
            strokeWidth={2}
            stroke={cn("var(--surface)", "border-[var(--border)]")}
          >
            {data.map(item => (
              <Cell key={item.name} fill={item.color || centreColor} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              return (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[12px] shadow-sm">
                  <div className="font-medium">
                    {payload[0].name}: ৳ {payload[0].value.toLocaleString()}
                  </div>
                </div>
              );
            }}
            wrapperStyle={{ outline: "none" }}
          />
        </PieChart>
      </ResponsiveContainer>
      {(centreLabel || centreSublabel) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          {centreLabel && (
            <div className="text-[28px] font-semibold tabular-nums">{centreLabel}</div>
          )}
          {centreSublabel && (
            <div className="text-[12px] text-[var(--text-muted)]">{centreSublabel}</div>
          )}
        </div>
      )}
    </div>
  );
}