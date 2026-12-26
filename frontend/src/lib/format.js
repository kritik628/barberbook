// Shops work in Indian time, so we always show Indian time.
const zone = { timeZone: "Asia/Kolkata" };

export const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { ...zone, hour: "numeric", minute: "2-digit" });

export const formatDay = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { ...zone, weekday: "short", day: "numeric", month: "short" });

export function partOfDay(iso) {
  const hour = Number(new Date(iso).toLocaleString("en-US", { ...zone, hour: "numeric", hourCycle: "h23" }));
  if (hour < 12) return "Morning";
  return hour < 17 ? "Afternoon" : "Evening";
}

// "2026-12-28" for today + n days, in India
export const dayFromToday = (n) =>
  new Date(Date.now() + n * 86400000).toLocaleDateString("en-CA", zone);

// Date "2026-12-28" and time "14:30" typed in India -> exact moment
export const toIso = (date, time) => new Date(`${date}T${time}:00+05:30`).toISOString();

// 600 <-> "10:00"
export const minutesToTime = (m) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const timeToMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const STATUS_LABEL = {
  PENDING_PAYMENT: "Waiting for payment",
  CONFIRMED: "Confirmed",
  COMPLETED: "Done",
  CANCELLED: "Cancelled",
  NO_SHOW: "Did not come",
  EXPIRED: "Payment time over",
};
