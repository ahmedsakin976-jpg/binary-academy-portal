import { formatPercent } from "@/components/dashboard/dashboard-format";

export const studentChartColors = ["var(--d-primary-fill)", "var(--d-blue)", "var(--d-violet)", "var(--d-amber)", "var(--d-rose)", "var(--d-slate)"];

export function studentMixRows(rows: { name: string; count: number }[]) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return rows.map((row, index) => {
    const color = studentChartColors[index % studentChartColors.length];
    const percent = total ? row.count / total * 100 : 0;
    return {
      data: { name: row.name, value: row.count, color },
      legend: { label: row.name, count: row.count, percent: formatPercent(percent), color },
    };
  });
}

export function studentBranchLabel(branch: string) {
  const normalized = branch.toLowerCase();
  if (normalized === "muktarpara") return "Muktarpara";
  if (normalized === "satpai") return "Satpai";
  if (normalized === "online") return "Online";
  return branch;
}
