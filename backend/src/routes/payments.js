const express = require("express");
const config = require("../config");
const prisma = require("../db");
const schemas = require("../lib/schemas");
const { AppError } = require("../lib/errors");
const validate = require("../middleware/validate");
const { requireLogin, requireRole } = require("../middleware/auth");
const payments = require("../services/payments");

const router = express.Router();

// Called by Razorpay's server, not by a logged-in user. The signature proves who it is.
// The signature is made from the exact bytes, so app.js keeps the body raw for this route.
router.post("/webhook", async (req, res) => {
  const result = await payments.handleWebhook({
    rawBody: Buffer.isBuffer(req.body) ? req.body : Buffer.from(""),
    signature: req.headers["x-razorpay-signature"],
    eventId: req.headers["x-razorpay-event-id"],
  });
  res.json({ result });
});

router.use(requireLogin, requireRole("CUSTOMER"));

router.post("/order", validate(schemas.paymentOrder), async (req, res) => {
  const booking = await prisma.booking.findFirst({
    where: { id: req.input.bookingId, customerId: req.user.id },
  });
  if (!booking) throw new AppError(404, "Booking not found");
  const payment = await payments.createOrder(booking);
  res.status(201).json({
    keyId: config.razorpayKeyId, // the key ID is public, the key SECRET never leaves the server
    orderId: payment.razorpayOrderId,
    amountPaise: payment.amountPaise,
  });
});

router.post("/verify", validate(schemas.paymentVerify), async (req, res) => {
  const booking = await payments.verifyPayment(req.input);
  res.json({ status: booking.status });
});

module.exports = router;
