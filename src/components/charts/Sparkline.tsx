import { useId } from "react";

export function Sparkline({ values, width = 120, height = 36, stroke = "var(--accent-600)", fill = "var(--accent-100)" }: {
  values: number[];
  width?: number;
  height?: number;
  stroke?: string;
  fill?: string;
}) {
  const gradientId = useId();
  if (values.length < 2) {
    return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible" aria-hidden="true"><line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" /></svg>;
  }
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const stepX = width / (values.length - 1);
  const points = values.map((value, index) => `${index * stepX},${height - 4 - ((value - min) / range) * (height - 8)}`);
  const linePath = `M ${points.join(" L ")}`;
  const areaPath = `M 0,${height} L ${points.join(" L ")} L ${width},${height} Z`;
  const lastX = (values.length - 1) * stepX;
  const lastY = height - 4 - ((values[values.length - 1] - min) / range) * (height - 8);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible" role="img" aria-label={`Sparkline with values ${values.join(", ")}`}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} stopOpacity="0.35" />
          <stop offset="100%" stopColor={fill} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r="3" fill={stroke} />
    </svg>
  );
}