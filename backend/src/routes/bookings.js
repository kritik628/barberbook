// What a logged-in customer can do with their own bookings.
const express = require("express");
const prisma = require("../db");
const schemas = require("../lib/schemas");
const { AppError } = require("../lib/errors");
const validate = require("../middleware/validate");
const { requireLogin, requireRole } = require("../middleware/auth");
const { createBooking, changeStatus } = require("../services/bookings");
const { paymentsEnabled } = require("../services/payments");

const router = express.Router();
router.use(requireLogin, requireRole("CUSTOMER"));

const details = {
  shop: { select: { name: true, slug: true, address: true, phone: true } },
  barber: { select: { name: true } },
  service: { select: { name: true, durationMin: true } },
  payment: { select: { status: true } },
};

// Finds a booking ONLY if it belongs to the logged-in customer.
async function findMine(req) {
  const booking = await prisma.booking.findFirst({
    where: { id: req.input.id, customerId: req.user.id },
    include: details,
  });
  if (!booking) throw new AppError(404, "Booking not found");
  return booking;
}

router.post("/", validate(schemas.createBooking), async (req, res) => {
  const { shopId, paymentMode } = req.input;
  const shop = await prisma.shop.findFirst({ where: { id: shopId, status: "ACTIVE" } });
  if (!shop) throw new AppError(404, "Shop not found");
  if (paymentMode === "ONLINE" && !(shop.onlinePayments && paymentsEnabled())) {
    throw new AppError(400, "This shop does not take online payment");
  }
  const booking = await createBooking({ ...req.input, customer: req.user });
  res.status(201).json({ booking });
});

router.get("/mine", async (req, res) => {
  const bookings = await prisma.booking.findMany({
    where: { customerId: req.user.id },
    include: details,
    orderBy: { startsAt: "desc" },
    take: 50,
  });
  res.json({ bookings });
});

router.get("/:id", validate(schemas.idParam, "params"), async (req, res) => {
  res.json({ booking: await findMine(req) });
});

router.post("/:id/cancel", validate(schemas.idParam, "params"), async (req, res) => {
  const booking = await findMine(req);
  if (booking.startsAt <= new Date()) throw new AppError(400, "This booking has already started");
  const updated = await changeStatus(booking, "CANCELLED", ["CONFIRMED", "PENDING_PAYMENT"]);
  res.json({ booking: updated });
});

module.exports = router;
