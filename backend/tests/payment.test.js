const crypto = require("crypto");
const request = require("supertest");

// We do not call the real Razorpay in tests. This fake returns order ids.
let mockOrderNumber = 0;
jest.mock("razorpay", () =>
  jest.fn(() => ({ orders: { create: async () => ({ id: `order_${++mockOrderNumber}` }) } }))
);

const app = require("../src/app");
const { prisma, resetDb, makeUser, makeShop, tomorrowAt } = require("./helpers");

let s, customer, booking, order;
const post = (url, user, data) => request(app).post(url).set("Authorization", user.auth).send(data);
const sign = (text, secret) => crypto.createHmac("sha256", secret).update(text).digest("hex");
const bookingNow = () => prisma.booking.findUnique({ where: { id: booking.id }, include: { payment: true } });

beforeEach(async () => {
  await resetDb();
  s = await makeShop();
  customer = await makeUser();
  const res = await post("/api/bookings", customer, {
    shopId: s.shop.id, barberId: s.barber.id, serviceId: s.haircut.id, startsAt: tomorrowAt(11), paymentMode: "ONLINE",
  });
  booking = res.body.booking;
  order = (await post("/api/payments/order", customer, { bookingId: booking.id })).body;
});
afterAll(() => prisma.$disconnect());

function verify(paymentId = "pay_1", signature = sign(`${order.orderId}|${paymentId}`, "fake-key-secret")) {
  return post("/api/payments/verify", customer, {
    razorpay_order_id: order.orderId, razorpay_payment_id: paymentId, razorpay_signature: signature,
  });
}
function webhook({ eventId = "evt_1", type = "payment.captured", secret = "fake-webhook-secret" } = {}) {
  const body = JSON.stringify({ event: type, payload: { payment: { entity: { id: "pay_1", order_id: order.orderId } } } });
  return request(app)
    .post("/api/payments/webhook")
    .set("Content-Type", "application/json")
    .set("x-razorpay-signature", sign(body, secret))
    .set("x-razorpay-event-id", eventId)
    .send(body);
}

test("the order amount is the price in paise, and the secret is not sent", async () => {
  expect(order.amountPaise).toBe(30000);
  expect(JSON.stringify(order)).not.toContain("fake-key-secret");
});

test("asking for the order twice gives the same order", async () => {
  const again = await post("/api/payments/order", customer, { bookingId: booking.id });
  expect(again.body.orderId).toBe(order.orderId);
});

test("a stranger cannot create an order for my booking", async () => {
  expect((await post("/api/payments/order", await makeUser(), { bookingId: booking.id })).status).toBe(404);
});

test("a correct signature confirms the booking", async () => {
  expect((await verify()).body.status).toBe("CONFIRMED");
  expect(await bookingNow()).toMatchObject({ status: "CONFIRMED", payment: { status: "PAID", razorpayPaymentId: "pay_1" } });
});

test("a wrong signature is rejected and the booking stays unpaid", async () => {
  expect((await verify("pay_1", "wrong")).status).toBe(400);
  expect((await verify("pay_1", "a".repeat(64))).status).toBe(400);
  expect((await bookingNow()).status).toBe("PENDING_PAYMENT");
});

test("the webhook alone confirms the booking (browser was closed)", async () => {
  expect((await webhook()).body.result).toBe("ok");
  expect((await bookingNow()).status).toBe("CONFIRMED");
});

test("a webhook with a wrong signature is rejected", async () => {
  expect((await webhook({ secret: "hacker" })).status).toBe(400);
  expect((await bookingNow()).status).toBe("PENDING_PAYMENT");
});

test("the same webhook sent 10 times at once is handled only once", async () => {
  const results = await Promise.all(Array.from({ length: 10 }, () => webhook()));
  expect(results.every((r) => r.status === 200)).toBe(true);
  expect(results.filter((r) => r.body.result === "ok")).toHaveLength(1);
  expect(results.filter((r) => r.body.result === "duplicate")).toHaveLength(9);
  expect(await prisma.webhookEvent.count()).toBe(1);
});

test("browser and webhook arriving together still give one payment", async () => {
  const [a, b] = await Promise.all([verify(), webhook()]);
  expect([a.status, b.status]).toEqual([200, 200]);
  expect(await prisma.payment.count({ where: { status: "PAID" } })).toBe(1);
});

test("other webhook events are ignored", async () => {
  expect((await webhook({ type: "payment.failed" })).status).toBe(200);
  expect((await bookingNow()).status).toBe("PENDING_PAYMENT");
});

test("paid late, slot still free: the booking is confirmed", async () => {
  await prisma.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } });
  await webhook();
  expect((await bookingNow()).status).toBe("CONFIRMED");
});

test("paid late, slot taken by someone else: marked for refund", async () => {
  await prisma.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } });
  const other = await makeUser();
  await post("/api/bookings", other, { shopId: s.shop.id, barberId: s.barber.id, serviceId: s.haircut.id, startsAt: tomorrowAt(11) });
  await webhook();
  expect(await bookingNow()).toMatchObject({ status: "EXPIRED", payment: { status: "REFUND_DUE" } });
});

test("cancelling a paid booking marks the money for refund", async () => {
  await verify();
  await post(`/api/bookings/${booking.id}/cancel`, customer);
  expect(await bookingNow()).toMatchObject({ status: "CANCELLED", payment: { status: "REFUND_DUE" } });
});
