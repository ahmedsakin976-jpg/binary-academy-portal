export function formatMoney(value: number | null | undefined) {
  return `৳ ${Math.round(Number(value ?? 0)).toLocaleString("en-US")}`;
}

export function formatPercent(value: number | null | undefined) {
  return `${Number(value ?? 0).toFixed(1)}%`;
}

export function formatDateDhaka(value: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));
}

export function formatTimeDhaka(value: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function formatCount(value: number | null | undefined) {
  return Number(value ?? 0).toLocaleString("en-US");
}

export function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] ?? "").join("").toUpperCase();
}

export function updatedLabel(iso: string | null) {
  if (!iso) return "Updated just now";
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  return minutes < 1 ? "Updated just now" : `Updated ${minutes} min ago`;
}
