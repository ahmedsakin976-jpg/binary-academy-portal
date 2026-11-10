import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/lib/utils";

export function DonutChart({
  data,
  centreLabel,
  centreSublabel,
}: {
  data: { name: string; value: number; color?: string }[];
  centreLabel?: string;
  centreSublabel?: string;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const centreColor = data[0]?.color || "var(--accent-600)";

  return (
    <div className="relative h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart compact margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <Pie
            data={data}
            dataKey="value"
            innerRadius="70%"
            outerRadius="100%"
            strokeWidth={2}
            stroke={cn("var(--surface)", "border-[var(--border)]")}
          >
            {data.map((item, index) => (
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