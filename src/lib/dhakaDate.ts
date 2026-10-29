export function todayInDhaka() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function monthStart(date: string) { return `${date.slice(0, 7)}-01`; }
export function monthEnd(date: string) {
  const [year, month] = date.slice(0, 7).split("-").map(Number);
  return `${year}-${String(month).padStart(2, "0")}-${String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, "0")}`;
}
export function shiftMonth(value: string, offset: number) {
  const [year, month] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function monthTitle(value: string) {
  const [year, month] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}
export function monthDayCount(value: string) {
  const [year, month] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
export function monthMondayOffset(value: string) {
  const [year, month] = value.split("-").map(Number);
  return (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
}
export function formatDhakaDate(value: string) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T12:00:00+06:00`);
  return date.toLocaleDateString("en-US", { timeZone: "Asia/Dhaka", year: "numeric", month: "short", day: "numeric" });
}
export function formatDhakaTimestamp(value: string) {
  return new Date(value).toLocaleString("en-US", { timeZone: "Asia/Dhaka", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
