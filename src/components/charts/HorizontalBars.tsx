import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from "recharts";
import { cn } from "@/lib/utils";

export function HorizontalBars({
  data,
  height = 240,
}: {
  data: { label: string; value: number; color?: string }[];
  height?: number;
}) {
  const max = Math.max(...data.map(d => d.value), 1);
  const gridLines = [0, Math.round(max / 4), Math.round(max / 2), Math.round((3 * max) / 4), max];

  return (
    <div className="relative" style={{ height: `${height}px` }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, bottom: 0, left: 0 }}>
          <XAxis type="number" domain={[0, max]} axisLine={false} tickLine={false} tick={{ fill: "var(--text-muted)", fontSize: 10 }} />
          <YAxis type="category" dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} width={56} />
          <Bar dataKey="value" barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {data.map((entry, index) => (
              <Cell key={entry.label} fill={entry.color || "var(--accent-600)"} />
            ))}
          </Bar>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              return (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[12px] shadow-sm">
                  <div className="font-medium">
                    {payload[0].payload.label}: ৳ {payload[0].value.toLocaleString()}
                  </div>
                </div>
              );
            }}
            wrapperStyle={{ outline: "none" }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}