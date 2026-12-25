// The shop dashboard, for barbers and shop owners.
//
// DATA ISOLATION: every query here uses req.user.shopId, which comes from the
// database. We never read a shop id from the request, so a barber of shop A
// has no way to even ask for the data of shop B.
const express = require("express");
const bcrypt = require("bcryptjs");
const prisma = require("../db");
const schemas = require("../lib/schemas");
const { AppError } = require("../lib/errors");
const { dayRange, dateToIst, istToDate } = require("../lib/time");
const validate = require("../middleware/validate");
const { requireLogin, requireRole } = require("../middleware/auth");
const { createBooking, changeStatus, withBarberLock } = require("../services/bookings");
const { getSlots, occupyingBookings } = require("../services/availability");
const { announceChange } = require("../socket");

const router = express.Router();
const ownerOnly = requireRole("SHOP_OWNER");
router.use(requireLogin, requireRole("BARBER", "SHOP_OWNER"));

// A barber may only touch their own calendar. The owner may touch the whole shop.
function onlyMyCalendar(user) {
  return user.role === "BARBER" ? { barberId: user.barber.id } : {};
}
async function checkBarber(user, barberId) {
  const barber = await prisma.barber.findFirst({ where: { id: barberId, shopId: user.shopId } });
  if (!barber || (user.role === "BARBER" && barber.id !== user.barber.id)) {
    throw new AppError(404, "Barber not found");
  }
}

// ---------- Shop overview ----------
router.get("/shop", async (req, res) => {
  const shop = await prisma.shop.findUnique({
    where: { id: req.user.shopId },
    include: {
      services: { orderBy: { id: "asc" } },
      barbers: { orderBy: { id: "asc" }, include: { user: { select: { phone: true, role: true } } } },
      hours: { orderBy: { weekday: "asc" } },
    },
  });
  res.json({ shop });
});

// ---------- Bookings ----------
router.get("/bookings", validate(schemas.dayQuery, "query"), async (req, res) => {
  const { from, to } = dayRange(req.input.date);
  const bookings = await prisma.booking.findMany({
    where: { shopId: req.user.shopId, ...onlyMyCalendar(req.user), startsAt: { gte: from, lt: to } },
    include: {
      barber: { select: { name: true } },
      service: { select: { name: true } },
      payment: { select: { status: true } },
    },
    orderBy: { startsAt: "asc" },
  });
  res.json({ bookings });
});

router.get("/availability", validate(schemas.availability, "query"), async (req, res) => {
  await checkBarber(req.user, req.input.barberId);
  const slots = await getSlots(prisma, { shopId: req.user.shopId, ...req.input, isStaff: true });
  res.json({ slots });
});

router.post("/bookings/walk-in", validate(schemas.walkIn), async (req, res) => {
  const { customerName, customerPhone, ...input } = req.input;
  await checkBarber(req.user, input.barberId);
  const booking = await createBooking({
    ...input,
    shopId: req.user.shopId,
    paymentMode: "AT_SHOP",
    customer: { name: customerName, phone: customerPhone },
    isStaff: true,
  });
  res.status(201).json({ booking });
});

router.patch(
  "/bookings/:id/status",
  validate(schemas.idParam, "params"),
  validate(schemas.bookingStatus),
  async (req, res) => {
    const { id, status } = req.input;
    const booking = await prisma.booking.findFirst({
      where: { id, shopId: req.user.shopId, ...onlyMyCalendar(req.user) },
    });
    if (!booking) throw new AppError(404, "Booking not found");
    if (status !== "CANCELLED" && booking.startsAt > new Date()) {
      throw new AppError(400, "You can do this only after the booking has started");
    }
    const allowedFrom = status === "CANCELLED" ? ["CONFIRMED", "PENDING_PAYMENT"] : ["CONFIRMED"];
    res.json({ booking: await changeStatus(booking, status, allowedFrom) });
  }
);

// ---------- Time off (lunch, leave) ----------
router.get("/time-off", async (req, res) => {
  const timeOff = await prisma.timeOff.findMany({
    where: { barber: { shopId: req.user.shopId }, ...onlyMyCalendar(req.user), endsAt: { gt: new Date() } },
    include: { barber: { select: { name: true } } },
    orderBy: { startsAt: "asc" },
  });
  res.json({ timeOff });
});

router.post("/time-off", validate(schemas.timeOff), async (req, res) => {
  const { barberId, startsAt, endsAt, reason } = req.input;
  await checkBarber(req.user, barberId);
  if (new Date(endsAt) <= new Date()) throw new AppError(400, "This time is already over");
  // Same lock as the booking engine, so a booking cannot sneak in at the same moment.
  const created = await withBarberLock(barberId, async (tx) => {
    const clash = await tx.booking.findFirst({
      where: { barberId, startsAt: { lt: endsAt }, endsAt: { gt: startsAt }, ...occupyingBookings(new Date()) },
    });
    if (clash) throw new AppError(409, "There is already a booking in this time. Cancel it first");
    return tx.timeOff.create({ data: { barberId, startsAt, endsAt, reason } });
  });
  announceChange({ shopId: req.user.shopId, barberId, startsAt: created.startsAt });
  res.status(201).json({ timeOff: created });
});

router.delete("/time-off/:id", validate(schemas.idParam, "params"), async (req, res) => {
  const found = await prisma.timeOff.findFirst({
    where: { id: req.input.id, barber: { shopId: req.user.shopId }, ...onlyMyCalendar(req.user) },
  });
  if (!found) throw new AppError(404, "Time off not found");
  await prisma.timeOff.delete({ where: { id: found.id } });
  announceChange({ shopId: req.user.shopId, barberId: found.barberId, startsAt: found.startsAt });
  res.json({ ok: true });
});

// ---------- Owner only from here ----------
router.patch("/shop", ownerOnly, validate(schemas.updateShop), async (req, res) => {
  const shop = await prisma.shop.update({ where: { id: req.user.shopId }, data: req.input });
  res.json({ shop });
});

router.put("/hours", ownerOnly, validate(schemas.hours), async (req, res) => {
  const { shopId } = req.user;
  await prisma.$transaction(
    req.input.hours.map(({ weekday, ...data }) =>
      prisma.shopHours.upsert({
        where: { shopId_weekday: { shopId, weekday } },
        update: data,
        create: { shopId, weekday, ...data },
      })
    )
  );
  res.json({ ok: true });
});

router.post("/services", ownerOnly, validate(schemas.createService), async (req, res) => {
  const service = await prisma.service.create({ data: { ...req.input, shopId: req.user.shopId } });
  res.status(201).json({ service });
});

router.patch(
  "/services/:id",
  ownerOnly,
  validate(schemas.idParam, "params"),
  validate(schemas.updateService),
  async (req, res) => {
    const { id, ...data } = req.input;
    const found = await prisma.service.findFirst({ where: { id, shopId: req.user.shopId } });
    if (!found) throw new AppError(404, "Service not found");
    res.json({ service: await prisma.service.update({ where: { id }, data }) });
  }
);

router.post("/barbers", ownerOnly, validate(schemas.createBarber), async (req, res) => {
  const { name, phone, password } = req.input;
  if (await prisma.user.findUnique({ where: { phone } })) {
    throw new AppError(409, "This phone number already has an account");
  }
  const { shopId } = req.user;
  const passwordHash = await bcrypt.hash(password, 10);
  const barber = await prisma.barber.create({
    data: {
      name,
      shop: { connect: { id: shopId } },
      user: { create: { name, phone, passwordHash, role: "BARBER", shopId } },
    },
  });
  res.status(201).json({ barber });
});

router.patch(
  "/barbers/:id",
  ownerOnly,
  validate(schemas.idParam, "params"),
  validate(schemas.updateBarber),
  async (req, res) => {
    const { id, newPassword, ...data } = req.input;
    const found = await prisma.barber.findFirst({ where: { id, shopId: req.user.shopId } });
    if (!found) throw new AppError(404, "Barber not found");
    if (newPassword && found.userId) {
      const passwordHash = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({ where: { id: found.userId }, data: { passwordHash } });
    }
    res.json({ barber: await prisma.barber.update({ where: { id }, data }) });
  }
);

// Numbers for the current month
router.get("/stats", ownerOnly, async (req, res) => {
  const from = istToDate(`${dateToIst(new Date()).date.slice(0, 7)}-01`, 0);
  const where = { shopId: req.user.shopId, startsAt: { gte: from } };
  const [byStatus, revenue, refundsDue] = await Promise.all([
    prisma.booking.groupBy({ by: ["status"], where, _count: true }),
    prisma.booking.aggregate({ where: { ...where, status: "COMPLETED" }, _sum: { priceInr: true } }),
    prisma.payment.count({ where: { status: "REFUND_DUE", booking: { shopId: req.user.shopId } } }),
  ]);
  res.json({
    bookings: Object.fromEntries(byStatus.map((row) => [row.status, row._count])),
    revenueInr: revenue._sum.priceInr ?? 0,
    refundsDue,
  });
});

module.exports = router;
