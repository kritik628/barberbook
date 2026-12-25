const request = require("supertest");
const app = require("../src/app");
const { expireOldHolds, isOverlapError } = require("../src/services/bookings");
const { prisma, resetDb, makeUser, makeShop, tomorrow, tomorrowAt } = require("./helpers");

let s; // the shop
let customer;
beforeEach(async () => {
  await resetDb();
  s = await makeShop();
  customer = await makeUser();
});
afterAll(() => prisma.$disconnect());

const book = (user, startsAt, extra = {}) =>
  request(app)
    .post("/api/bookings")
    .set("Authorization", user.auth)
    .send({ shopId: s.shop.id, barberId: s.barber.id, serviceId: s.haircut.id, startsAt, ...extra });

async function freeSlots(extra = {}) {
  const query = { barberId: s.barber.id, serviceId: s.haircut.id, date: tomorrow(), ...extra };
  const res = await request(app).get(`/api/shops/${s.shop.slug}/availability`).query(query);
  return res.body.slots.filter((slot) => slot.available).map((slot) => slot.startsAt);
}

test("a customer can book a free slot", async () => {
  const res = await book(customer, tomorrowAt(11));
  expect(res.status).toBe(201);
  expect(res.body.booking).toMatchObject({ status: "CONFIRMED", priceInr: 300 });
  expect(res.body.booking.endsAt).toBe(tomorrowAt(11, 30));
});

test("30 people book the same slot at the same time: exactly 1 wins, 29 get 409", async () => {
  const people = await Promise.all(Array.from({ length: 30 }, () => makeUser()));
  const results = await Promise.all(people.map((p) => book(p, tomorrowAt(11))));
  const statuses = results.map((r) => r.status);
  expect(statuses.filter((code) => code === 201)).toHaveLength(1);
  expect(statuses.filter((code) => code === 409)).toHaveLength(29);
  expect(await prisma.booking.count()).toBe(1);
});

test("overlapping bookings that start at different times also conflict", async () => {
  await book(customer, tomorrowAt(11)); // 11:00 to 11:30
  expect((await book(customer, tomorrowAt(11, 15))).status).toBe(409);
  expect((await book(customer, tomorrowAt(10, 45))).status).toBe(409);
});

test("back-to-back bookings are allowed", async () => {
  await book(customer, tomorrowAt(11));
  expect((await book(customer, tomorrowAt(11, 30))).status).toBe(201);
  expect((await book(customer, tomorrowAt(10, 30))).status).toBe(201);
});

test("two barbers can be booked at the same time", async () => {
  await book(customer, tomorrowAt(11));
  expect((await book(customer, tomorrowAt(11), { barberId: s.barber2.id })).status).toBe(201);
});

test("the database itself refuses an overlap, even without our code", async () => {
  const row = {
    shopId: s.shop.id, barberId: s.barber.id, serviceId: s.haircut.id,
    customerName: "X", customerPhone: "", priceInr: 1,
    startsAt: tomorrowAt(11), endsAt: tomorrowAt(11, 30),
  };
  await prisma.booking.create({ data: row });
  const error = await prisma.booking.create({ data: row }).catch((err) => err);
  expect(isOverlapError(error)).toBe(true);
});

test("a booked slot disappears and a cancelled one comes back", async () => {
  const { body } = await book(customer, tomorrowAt(11));
  expect(await freeSlots()).not.toContain(tomorrowAt(11));
  const cancel = await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set("Authorization", customer.auth);
  expect(cancel.body.booking.status).toBe("CANCELLED");
  expect(await freeSlots()).toContain(tomorrowAt(11));
});

test("a booking cannot be cancelled twice", async () => {
  const { body } = await book(customer, tomorrowAt(11));
  const cancel = () => request(app).post(`/api/bookings/${body.booking.id}/cancel`).set("Authorization", customer.auth);
  expect((await cancel()).status).toBe(200);
  expect((await cancel()).status).toBe(409);
});

test("the last slot must finish before closing time", async () => {
  const slots = await freeSlots(); // haircut = 30 min, shop closes at 20:00
  expect(slots[0]).toBe(tomorrowAt(10));
  expect(slots.at(-1)).toBe(tomorrowAt(19, 30));
});

test("closed days have no slots", async () => {
  await prisma.shopHours.updateMany({ where: { shopId: s.shop.id }, data: { closed: true } });
  expect(await freeSlots()).toEqual([]);
  expect((await book(customer, tomorrowAt(11))).status).toBe(400);
});

test("past, off-grid and outside-hours times are rejected", async () => {
  expect((await book(customer, "2020-01-01T05:30:00.000Z")).status).toBe(400);
  expect((await book(customer, tomorrowAt(11, 7))).status).toBe(400);
  expect((await book(customer, tomorrowAt(23))).status).toBe(400);
});

test("the price comes from the database, not from the browser", async () => {
  const res = await book(customer, tomorrowAt(11), { priceInr: 1 });
  expect(res.body.booking.priceInr).toBe(300);
});

test("one customer can hold at most 5 upcoming bookings", async () => {
  for (const hour of [10, 11, 12, 13, 14]) expect((await book(customer, tomorrowAt(hour))).status).toBe(201);
  expect((await book(customer, tomorrowAt(15))).status).toBe(400);
});

test("a customer cannot see or cancel someone else's booking", async () => {
  const { body } = await book(customer, tomorrowAt(11));
  const stranger = await makeUser();
  const url = `/api/bookings/${body.booking.id}`;
  expect((await request(app).get(url).set("Authorization", stranger.auth)).status).toBe(404);
  expect((await request(app).post(`${url}/cancel`).set("Authorization", stranger.auth)).status).toBe(404);
  expect((await request(app).get(url).set("Authorization", customer.auth)).status).toBe(200);
});

test("my bookings lists only my own", async () => {
  await book(customer, tomorrowAt(11));
  await book(await makeUser(), tomorrowAt(12));
  const res = await request(app).get("/api/bookings/mine").set("Authorization", customer.auth);
  expect(res.body.bookings).toHaveLength(1);
});

test("an unpaid hold blocks the slot, then frees it after it expires", async () => {
  const { body } = await book(customer, tomorrowAt(11), { paymentMode: "ONLINE" });
  expect(body.booking.status).toBe("PENDING_PAYMENT");
  const other = await makeUser();
  expect((await book(other, tomorrowAt(11))).status).toBe(409);

  await prisma.booking.update({ where: { id: body.booking.id }, data: { holdExpiresAt: new Date(Date.now() - 1000) } });
  expect((await book(other, tomorrowAt(11))).status).toBe(201);
});

test("the cleanup expires old holds", async () => {
  const { body } = await book(customer, tomorrowAt(11), { paymentMode: "ONLINE" });
  await prisma.booking.update({ where: { id: body.booking.id }, data: { holdExpiresAt: new Date(Date.now() - 1000) } });
  expect(await expireOldHolds()).toBe(1);
  expect((await prisma.booking.findUnique({ where: { id: body.booking.id } })).status).toBe("EXPIRED");
});
