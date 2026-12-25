// THE BOOKING ENGINE. The most important file of the project.
//
// Two layers stop double booking:
//   1. A row lock: bookings for the same barber are handled one at a time.
//   2. A database rule (exclusion constraint): even if layer 1 had a bug,
//      PostgreSQL refuses to store two overlapping bookings.
const prisma = require("../db");
const { AppError } = require("../lib/errors");
const { addMinutes, dateToIst } = require("../lib/time");
const { getSlots, loadShopItems } = require("./availability");
const { announceChange } = require("../socket");

const HOLD_MINUTES = 10;
const MAX_UPCOMING = 5;
const SLOT_TAKEN = "This slot was just booked by someone else. Please pick another one";

// Runs `work` in a transaction while holding the lock of one barber.
// Anyone else who wants the same barber waits here until we finish.
function withBarberLock(barberId, work) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Barber" WHERE id = ${barberId} FOR UPDATE`;
    return work(tx);
  });
}

// 23P01 is PostgreSQL's code for "exclusion constraint violated".
function isOverlapError(err) {
  const text = `${err.message} ${JSON.stringify(err.meta ?? "")} ${JSON.stringify(err.cause ?? "")}`;
  return text.includes("23P01") || text.includes("no_overlapping_bookings");
}

// Unpaid bookings whose 10 minutes are over give their slot back.
async function releaseExpiredHolds(tx, barberId) {
  await tx.booking.updateMany({
    where: { barberId, status: "PENDING_PAYMENT", holdExpiresAt: { lte: new Date() } },
    data: { status: "EXPIRED" },
  });
}

async function createBooking({ shopId, barberId, serviceId, startsAt, paymentMode, customer, isStaff = false }) {
  const start = new Date(startsAt);

  let booking;
  try {
    booking = await withBarberLock(barberId, async (tx) => {
      const { service } = await loadShopItems(tx, { shopId, barberId, serviceId });
      await releaseExpiredHolds(tx, barberId);

      if (customer.id) {
        const upcoming = await tx.booking.count({
          where: {
            customerId: customer.id,
            status: { in: ["CONFIRMED", "PENDING_PAYMENT"] },
            startsAt: { gt: new Date() },
          },
        });
        if (upcoming >= MAX_UPCOMING) {
          throw new AppError(400, `You can have at most ${MAX_UPCOMING} upcoming bookings`);
        }
      }

      // Never trust the browser: work out the free slots again on the server.
      const slots = await getSlots(tx, { shopId, barberId, serviceId, date: dateToIst(start).date, isStaff });
      const slot = slots.find((s) => s.startsAt === start.toISOString());
      if (!slot) throw new AppError(400, "This is not a valid time slot");
      if (!slot.available) throw new AppError(409, SLOT_TAKEN);

      const isOnline = paymentMode === "ONLINE";
      return tx.booking.create({
        data: {
          shopId,
          barberId,
          serviceId,
          customerId: customer.id ?? null,
          customerName: customer.name,
          customerPhone: customer.phone,
          startsAt: start,
          endsAt: addMinutes(start, service.durationMin),
          priceInr: service.priceInr, // price from the database, not from the browser
          paymentMode,
          status: isOnline ? "PENDING_PAYMENT" : "CONFIRMED",
          holdExpiresAt: isOnline ? addMinutes(new Date(), HOLD_MINUTES) : null,
        },
      });
    });
  } catch (err) {
    if (isOverlapError(err)) throw new AppError(409, SLOT_TAKEN);
    throw err;
  }

  announceChange(booking); // only after the transaction is saved
  if (booking.status === "PENDING_PAYMENT") {
    // Come back when the 10 minutes are over and free the slot if it is still unpaid.
    const timer = setTimeout(cleanUp, HOLD_MINUTES * 60 * 1000 + 1000);
    timer.unref(); // this timer alone should not keep the program alive
  }
  return booking;
}

// Changes the status of a booking. `allowedFrom` lists the statuses we may change.
async function changeStatus(booking, newStatus, allowedFrom) {
  const updated = await withBarberLock(booking.barberId, async (tx) => {
    const current = await tx.booking.findUnique({ where: { id: booking.id }, include: { payment: true } });
    if (!allowedFrom.includes(current.status)) {
      throw new AppError(409, `This booking is already ${current.status.toLowerCase().replace("_", " ")}`);
    }
    if (newStatus === "CANCELLED" && current.payment?.status === "PAID") {
      await tx.payment.update({ where: { id: current.payment.id }, data: { status: "REFUND_DUE" } });
    }
    return tx.booking.update({ where: { id: booking.id }, data: { status: newStatus } });
  });
  announceChange(updated);
  return updated;
}

// Frees the slots of people who did not pay in time and tells everyone who is watching.
async function expireOldHolds() {
  const expired = await prisma.booking.findMany({
    where: { status: "PENDING_PAYMENT", holdExpiresAt: { lte: new Date() } },
  });
  for (const barberId of new Set(expired.map((b) => b.barberId))) {
    await withBarberLock(barberId, (tx) => releaseExpiredHolds(tx, barberId));
  }
  expired.forEach(announceChange);
  return expired.length;
}

function cleanUp() {
  return expireOldHolds().catch((err) => console.error("Could not expire old holds:", err.message));
}

module.exports = { createBooking, changeStatus, expireOldHolds, cleanUp, withBarberLock, isOverlapError };
