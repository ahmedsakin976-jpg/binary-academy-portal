import { LineChart, Line, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/lib/utils";

export function Sparkline({
  data,
  color = "var(--accent-600)",
  height = 32,
}: {
  data: { value: number; label?: string }[];
  color?: string;
  height?: number;
}) {
  const max = Math.max(...data.map(d => d.value), 1);
  const min = Math.min(...data.map(d => d.value), 0);
  const range = max - min || 1;
  const y = (v: number) => ((1 - (v - min) / range) * 100).toFixed(2);

  return (
    <div className="relative h-full w-full" style={{ height: `${height}px` }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} compact margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={false}
            activeDot={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              return (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[12px] shadow-sm">
                  <div className="font-medium">৳ {payload[0].value.toLocaleString()}</div>
                </div>
              );
            }}
            wrapperStyle={{ outline: "none" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
