// Razorpay payments. Golden rule: never believe the browser when it says "paid".
// We only believe a signature that was made with a secret key.
const crypto = require("crypto");
const Razorpay = require("razorpay");
const config = require("../config");
const prisma = require("../db");
const { AppError } = require("../lib/errors");
const { occupyingBookings } = require("./availability");
const { announceChange } = require("../socket");

const paymentsEnabled = () => Boolean(config.razorpayKeyId && config.razorpayKeySecret);

// Makes our own signature and compares it with the one we received.
function signatureMatches(text, signature, secret) {
  if (!secret || !signature) return false;
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(text).digest("hex"));
  const received = Buffer.from(String(signature));
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

async function createOrder(booking) {
  if (!paymentsEnabled()) throw new AppError(503, "Online payment is not set up yet");
  if (booking.status !== "PENDING_PAYMENT" || booking.holdExpiresAt <= new Date()) {
    throw new AppError(409, "The time to pay for this booking is over. Please book again");
  }
  const existing = await prisma.payment.findUnique({ where: { bookingId: booking.id } });
  if (existing) return existing; // the customer re-opened the payment window

  const razorpay = new Razorpay({ key_id: config.razorpayKeyId, key_secret: config.razorpayKeySecret });
  let order;
  try {
    order = await razorpay.orders.create({
      amount: booking.priceInr * 100, // Razorpay counts in paise
      currency: "INR",
      receipt: `booking_${booking.id}`,
    });
  } catch (err) {
    console.error("Razorpay order failed:", err.statusCode, err.error?.description ?? err.message);
    throw new AppError(502, "The payment service is not answering. Please try again in a minute");
  }
  return prisma.payment.create({
    data: { bookingId: booking.id, razorpayOrderId: order.id, amountPaise: booking.priceInr * 100 },
  });
}

// Marks a payment as paid. Safe to call many times (idempotent):
// the first call does the work, every later call changes nothing.
async function markPaid(tx, orderId, paymentId) {
  const found = await tx.payment.findUnique({ where: { razorpayOrderId: orderId }, include: { booking: true } });
  if (!found) return null; // not one of our orders

  await tx.$queryRaw`SELECT id FROM "Barber" WHERE id = ${found.booking.barberId} FOR UPDATE`;
  // Read again: things may have changed while we waited for the lock.
  const payment = await tx.payment.findUnique({ where: { id: found.id }, include: { booking: true } });
  const { booking } = payment;
  if (payment.status !== "CREATED") return { booking, changed: false };

  let slotIsOurs = booking.status === "PENDING_PAYMENT";
  if (booking.status === "EXPIRED") {
    // Paid late. Give the slot back only if nobody else took it.
    const clash = await tx.booking.findFirst({
      where: {
        barberId: booking.barberId,
        startsAt: { lt: booking.endsAt },
        endsAt: { gt: booking.startsAt },
        ...occupyingBookings(new Date()),
      },
    });
    slotIsOurs = !clash;
    if (slotIsOurs) {
      // An unpaid hold that ran out may still sit on the slot. Clear it first.
      await tx.booking.updateMany({
        where: { barberId: booking.barberId, status: "PENDING_PAYMENT", holdExpiresAt: { lte: new Date() } },
        data: { status: "EXPIRED" },
      });
    }
  }

  await tx.payment.update({
    where: { id: payment.id },
    data: { razorpayPaymentId: paymentId, status: slotIsOurs ? "PAID" : "REFUND_DUE" },
  });
  if (!slotIsOurs) return { booking, changed: true };
  const confirmed = await tx.booking.update({
    where: { id: booking.id },
    data: { status: "CONFIRMED", holdExpiresAt: null },
  });
  return { booking: confirmed, changed: true };
}

// Path 1: the customer's browser comes back from Razorpay.
async function verifyPayment({ razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature }) {
  if (!signatureMatches(`${orderId}|${paymentId}`, signature, config.razorpayKeySecret)) {
    throw new AppError(400, "Payment signature is not valid");
  }
  const result = await prisma.$transaction((tx) => markPaid(tx, orderId, paymentId));
  if (!result) throw new AppError(404, "Payment not found");
  if (result.changed) announceChange(result.booking);
  return result.booking;
}

// Path 2: Razorpay's server calls us directly (works even if the browser was closed).
async function handleWebhook({ rawBody, signature, eventId }) {
  if (!signatureMatches(rawBody, signature, config.razorpayWebhookSecret)) {
    throw new AppError(400, "Webhook signature is not valid");
  }
  if (!eventId) throw new AppError(400, "Webhook event id is missing");
  const event = JSON.parse(rawBody.toString("utf8"));

  const result = await prisma.$transaction(async (tx) => {
    // The event id is the primary key. A repeated event inserts 0 rows.
    const { count } = await tx.webhookEvent.createMany({
      data: [{ id: eventId, type: String(event.event) }],
      skipDuplicates: true,
    });
    if (count === 0) return { duplicate: true };
    if (event.event !== "payment.captured") return { ignored: true };
    const payment = event.payload.payment.entity;
    return markPaid(tx, payment.order_id, payment.id);
  });
  if (result?.changed) announceChange(result.booking);
  return result?.duplicate ? "duplicate" : "ok";
}

module.exports = { paymentsEnabled, createOrder, verifyPayment, handleWebhook };
