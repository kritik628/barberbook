// Time helpers. The database stores exact moments (UTC).
// Shops think in Indian time, which is always UTC + 5:30.
const IST_OFFSET_MIN = 330;
const MINUTE = 60 * 1000;

// ("2026-12-28", 600) -> the exact moment of 10:00 AM in India on that day
function istToDate(dateString, minutesAfterMidnight) {
  const midnightUtc = Date.parse(`${dateString}T00:00:00Z`);
  return new Date(midnightUtc + (minutesAfterMidnight - IST_OFFSET_MIN) * MINUTE);
}

// exact moment -> { date: "2026-12-28", minutes: 600 } in Indian time
function dateToIst(date) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MIN * MINUTE);
  return {
    date: shifted.toISOString().slice(0, 10),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

// 0 = Sunday ... 6 = Saturday
function weekdayOf(dateString) {
  return new Date(`${dateString}T00:00:00Z`).getUTCDay();
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * MINUTE);
}

// Start and end of one Indian calendar day
function dayRange(dateString) {
  return { from: istToDate(dateString, 0), to: istToDate(dateString, 24 * 60) };
}

module.exports = { istToDate, dateToIst, weekdayOf, addMinutes, dayRange };
