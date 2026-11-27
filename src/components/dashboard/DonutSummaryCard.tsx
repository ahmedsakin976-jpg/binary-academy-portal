import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { DashboardCard, CardEmpty, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { formatMoney, formatPercent } from "@/components/dashboard/dashboard-format";
import type { FinanceData, OverviewData } from "@/components/dashboard/useDashboardData";

type Props = {
  kind: "fees" | "methods";
  overview: OverviewData | null;
  finance: FinanceData | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
};
type Slice = { name: string; value: number; color: string };

export function DonutSummaryCard({ kind, overview, finance, loading, error, retry }: Props) {
  const title = kind === "fees" ? "Fees collected" : "Payment methods";
  const methods = ["bkash", "nagad", "cash"].map(method => finance?.payment_methods.find(item => item.method === method) ?? { method: method as "bkash" | "nagad" | "cash", amount: 0, count: 0 });
  const totalTransactions = methods.reduce((total, method) => total + method.count, 0);
  const methodColors = ["var(--d-primary-fill)", "var(--d-blue)", "var(--d-violet)"];
  const methodNames = ["bKash", "Nagad", "Cash"];
  const remaining = Math.max(0, Number(overview?.stats.payable_total ?? 0) - Number(overview?.stats.paid_total ?? 0));
  const slices: Slice[] = kind === "fees" ? [
    { name: "Paid", value: Number(overview?.stats.paid_total ?? 0), color: "var(--d-primary-fill)" },
    { name: "Remaining", value: remaining, color: "var(--d-track)" },
  ] : methods.map((method, index) => ({ name: methodNames[index], value: Number(method.count), color: methodColors[index] }));
  const collectionRate = Number(overview?.stats.collection_rate ?? 0);
  const headline = kind === "fees" ? `${formatPercent(collectionRate)} of payable fees collected` : "Approved payments by method";
  const noMethods = methods.every(method => method.amount === 0 && method.count === 0);

  return (
    <DashboardCard title={title} description={kind === "fees" ? "Current month collection rate" : "Selected month"} className="dash-donut-card" id={`donut-${kind}`}>
      {loading ? <CardLoading className="dash-donut-loading"/> : error ? <CardError message="Could not load this chart" onRetry={retry}/> : kind === "fees" && overview?.stats.collection_rate == null ? <CardEmpty title="No active fees" help="There are no payable fees to show a collection rate."/> : kind === "methods" && noMethods ? <CardEmpty title="No payments yet" help="Approved payments will appear here."/> : <>
        <div className="dash-donut-layout">
          <div className="dash-donut-visual" role="img" aria-label={headline}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={slices} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" stroke="var(--d-card)" strokeWidth={3} isAnimationActive={false}>
                  {slices.map(slice => <Cell key={slice.name} fill={slice.color}/>)}
                </Pie>
                <Tooltip formatter={value => formatMoney(Number(value))}/>
              </PieChart>
            </ResponsiveContainer>
            {kind === "fees" && <strong className="dash-donut-center tabular-nums">{formatPercent(collectionRate)}</strong>}
          </div>
        </div>
        <div className="dash-legend">
          {kind === "fees" ? <>
            <LegendRow color="var(--d-primary-fill)" label="Paid" amount={formatMoney(overview?.stats.paid_total)} percent={formatPercent(collectionRate)}/>
            <LegendRow color="var(--d-track)" label="Remaining" amount={formatMoney(remaining)} percent={formatPercent(100 - collectionRate)}/>
          </> : methods.map((method, index) => <LegendRow key={method.method} color={methodColors[index]} label={methodNames[index]} amount={`${formatMoney(method.amount)} · ${method.count} txns`} percent={formatPercent(totalTransactions ? method.count / totalTransactions * 100 : 0)}/>) }
        </div>
      </>}
    </DashboardCard>
  );
}

function LegendRow({ color, label, amount, percent }: { color: string; label: string; amount: string; percent: string }) {
  return <div className="dash-legend-row"><span className="dash-legend-label"><i className="dash-legend-dot" style={{ background: color }}/>{label}<small>{amount}</small></span><strong className="tabular-nums">{percent}</strong></div>;
}
