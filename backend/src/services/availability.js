// Works out which time slots are free.
const { istToDate, dateToIst, weekdayOf, addMinutes, dayRange } = require("../lib/time");
const { AppError } = require("../lib/errors");

const SLOT_STEP_MIN = 15;
const MAX_DAYS_AHEAD = 30;

// Bookings that really occupy the barber's time.
// An unpaid booking only counts while its 10-minute hold is still running.
function occupyingBookings(now) {
  return {
    OR: [
      { status: { in: ["CONFIRMED", "COMPLETED"] } },
      { status: "PENDING_PAYMENT", holdExpiresAt: { gt: now } },
    ],
  };
}

// Finds the barber and service, and makes sure BOTH belong to this shop.
async function loadShopItems(db, { shopId, barberId, serviceId }) {
  const [barber, service] = await Promise.all([
    db.barber.findFirst({ where: { id: barberId, shopId, active: true } }),
    db.service.findFirst({ where: { id: serviceId, shopId, active: true } }),
  ]);
  if (!barber) throw new AppError(404, "Barber not found in this shop");
  if (!service) throw new AppError(404, "Service not found in this shop");
  return { barber, service };
}

// Staff may use a slot that started a few minutes ago (a walk-in at 5:07 takes 5:00).
function earliestStart(now, isStaff) {
  return isStaff ? addMinutes(now, -SLOT_STEP_MIN) : now;
}

async function getSlots(db, { shopId, barberId, serviceId, date, isStaff = false }) {
  const { service } = await loadShopItems(db, { shopId, barberId, serviceId });
  const now = new Date();
  const lastDate = dateToIst(addMinutes(now, MAX_DAYS_AHEAD * 24 * 60)).date;
  if (date < dateToIst(now).date || date > lastDate) return [];

  const hours = await db.shopHours.findUnique({
    where: { shopId_weekday: { shopId, weekday: weekdayOf(date) } },
  });
  if (!hours || hours.closed) return [];

  const { from, to } = dayRange(date);
  const overlapsDay = { startsAt: { lt: to }, endsAt: { gt: from } };
  const [bookings, timeOff] = await Promise.all([
    db.booking.findMany({
      where: { barberId, ...overlapsDay, ...occupyingBookings(now) },
      select: { startsAt: true, endsAt: true },
    }),
    db.timeOff.findMany({
      where: { barberId, ...overlapsDay },
      select: { startsAt: true, endsAt: true },
    }),
  ]);
  const busy = [...bookings, ...timeOff];

  const slots = [];
  for (let m = hours.opensAt; m + service.durationMin <= hours.closesAt; m += SLOT_STEP_MIN) {
    const startsAt = istToDate(date, m);
    const endsAt = addMinutes(startsAt, service.durationMin);
    if (startsAt < earliestStart(now, isStaff)) continue;
    // Two time ranges overlap when each one starts before the other one ends.
    const taken = busy.some((b) => b.startsAt < endsAt && b.endsAt > startsAt);
    slots.push({ startsAt: startsAt.toISOString(), available: !taken });
  }
  return slots;
}

module.exports = { getSlots, loadShopItems, occupyingBookings, SLOT_STEP_MIN };
