const request = require("supertest");
const app = require("../src/app");
const { prisma, resetDb, makeUser, makeShop, tomorrow, tomorrowAt } = require("./helpers");

let a; // shop A
let b; // shop B, a different tenant
let customer;
beforeEach(async () => {
  await resetDb();
  a = await makeShop("shop-a");
  b = await makeShop("shop-b");
  customer = await makeUser();
});
afterAll(() => prisma.$disconnect());

const call = (method, url, user, data) => {
  const req = request(app)[method](url).set("Authorization", user.auth);
  return method === "get" ? req.query(data ?? {}) : req.send(data ?? {});
};
const bookingIn = (s, extra = {}) =>
  prisma.booking.create({
    data: {
      shopId: s.shop.id, barberId: s.barber.id, serviceId: s.haircut.id, customerId: customer.id,
      customerName: "Aman", customerPhone: "9876543210", priceInr: 300,
      startsAt: tomorrowAt(11), endsAt: tomorrowAt(11, 30), ...extra,
    },
  });

describe("shops cannot touch each other", () => {
  test("an owner sees only bookings of their own shop", async () => {
    await bookingIn(a);
    await bookingIn(b);
    const res = await call("get", "/api/manage/bookings", a.owner, { date: tomorrow() });
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].shopId).toBe(a.shop.id);
  });

  test("an owner cannot change a booking, service or barber of another shop", async () => {
    const theirs = await bookingIn(b);
    const tries = [
      call("patch", `/api/manage/bookings/${theirs.id}/status`, a.owner, { status: "CANCELLED" }),
      call("patch", `/api/manage/services/${b.haircut.id}`, a.owner, { priceInr: 1 }),
      call("patch", `/api/manage/barbers/${b.barber.id}`, a.owner, { active: false }),
    ];
    for (const res of await Promise.all(tries)) expect(res.status).toBe(404);
    expect((await prisma.service.findUnique({ where: { id: b.haircut.id } })).priceInr).toBe(300);
  });

  test("a booking cannot mix a shop with another shop's barber", async () => {
    const res = await call("post", "/api/bookings", customer, {
      shopId: a.shop.id, barberId: b.barber.id, serviceId: a.haircut.id, startsAt: tomorrowAt(11),
    });
    expect(res.status).toBe(404);
  });

  test("a shop id sent by the owner is ignored", async () => {
    await call("patch", "/api/manage/shop", a.owner, { name: "New name", shopId: b.shop.id, id: b.shop.id });
    expect((await prisma.shop.findUnique({ where: { id: b.shop.id } })).name).toBe("shop-b");
    expect((await prisma.shop.findUnique({ where: { id: a.shop.id } })).name).toBe("New name");
  });
});

describe("the 4 roles", () => {
  test("customers cannot open the dashboard or admin area", async () => {
    expect((await call("get", "/api/manage/shop", customer)).status).toBe(403);
    expect((await call("get", "/api/admin/shops", customer)).status).toBe(403);
  });

  test("a barber cannot do owner things", async () => {
    expect((await call("get", "/api/manage/stats", a.barberUser)).status).toBe(403);
    expect((await call("post", "/api/manage/services", a.barberUser, { name: "Free", priceInr: 1, durationMin: 15 })).status).toBe(403);
  });

  test("a barber sees only their own bookings", async () => {
    await bookingIn(a);
    await bookingIn(a, { barberId: a.barber2.id });
    const list = (user) => call("get", "/api/manage/bookings", user, { date: tomorrow() });
    expect((await list(a.barberUser)).body.bookings).toHaveLength(1);
    expect((await list(a.owner)).body.bookings).toHaveLength(2);
  });

  test("an owner cannot use the admin area", async () => {
    expect((await call("patch", `/api/admin/shops/${a.shop.id}/status`, a.owner, { status: "ACTIVE" })).status).toBe(403);
  });

  test("the admin can approve and suspend a shop", async () => {
    const admin = await makeUser("PLATFORM_ADMIN");
    const res = await call("patch", `/api/admin/shops/${a.shop.id}/status`, admin, { status: "SUSPENDED" });
    expect(res.body.shop.status).toBe("SUSPENDED");
    expect((await request(app).get("/api/shops/shop-a")).status).toBe(404);
    expect((await call("get", "/api/admin/shops", admin)).body.shops).toHaveLength(2);
    expect((await call("get", "/api/admin/stats", admin)).body).toMatchObject({ shops: 1, customers: 1 });
  });
});

describe("daily work in the shop", () => {
  test("a walk-in customer can be added without an account", async () => {
    const res = await call("post", "/api/manage/bookings/walk-in", a.barberUser, {
      barberId: a.barber.id, serviceId: a.beard.id, startsAt: tomorrowAt(12), customerName: "Walk In",
    });
    expect(res.status).toBe(201);
    expect(res.body.booking.customerId).toBeNull();
  });

  test("a walk-in cannot take a slot that is already booked", async () => {
    await bookingIn(a);
    const res = await call("post", "/api/manage/bookings/walk-in", a.owner, {
      barberId: a.barber.id, serviceId: a.beard.id, startsAt: tomorrowAt(11), customerName: "Walk In",
    });
    expect(res.status).toBe(409);
  });

  test("a booking is completed only after it has started, and counts as income", async () => {
    const future = await bookingIn(a);
    expect((await call("patch", `/api/manage/bookings/${future.id}/status`, a.owner, { status: "COMPLETED" })).status).toBe(400);
    const started = await bookingIn(a, { startsAt: new Date(Date.now() - 60000), endsAt: new Date(Date.now() + 60000) });
    expect((await call("patch", `/api/manage/bookings/${started.id}/status`, a.barberUser, { status: "COMPLETED" })).status).toBe(200);
    expect((await call("get", "/api/manage/stats", a.owner)).body.bookings.COMPLETED).toBe(1);
  });

  test("time off blocks slots and can be removed", async () => {
    const off = { barberId: a.barber.id, startsAt: tomorrowAt(13), endsAt: tomorrowAt(14), reason: "Lunch" };
    const created = await call("post", "/api/manage/time-off", a.barberUser, off);
    expect(created.status).toBe(201);
    const slot = async () => {
      const res = await call("get", "/api/manage/availability", a.barberUser, { barberId: a.barber.id, serviceId: a.haircut.id, date: tomorrow() });
      return res.body.slots.find((x) => x.startsAt === tomorrowAt(13)).available;
    };
    expect(await slot()).toBe(false);
    expect((await call("get", "/api/manage/time-off", a.barberUser)).body.timeOff).toHaveLength(1);
    await call("delete", `/api/manage/time-off/${created.body.timeOff.id}`, a.barberUser);
    expect(await slot()).toBe(true);
  });

  test("time off is refused when a booking is already there", async () => {
    await bookingIn(a);
    const off = { barberId: a.barber.id, startsAt: tomorrowAt(10), endsAt: tomorrowAt(12) };
    expect((await call("post", "/api/manage/time-off", a.owner, off)).status).toBe(409);
  });

  test("the owner can add a service and a barber who can log in", async () => {
    expect((await call("post", "/api/manage/services", a.owner, { name: "Facial", priceInr: 500, durationMin: 45 })).status).toBe(201);
    const barber = { name: "Sohan", phone: "9811111111", password: "password123" };
    expect((await call("post", "/api/manage/barbers", a.owner, barber)).status).toBe(201);
    const login = await request(app).post("/api/auth/login").send(barber);
    expect(login.body.user).toMatchObject({ role: "BARBER", shopId: a.shop.id });
  });

  test("the owner can change opening hours", async () => {
    const hours = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt: 540, closesAt: 1080, closed: false }));
    expect((await call("put", "/api/manage/hours", a.owner, { hours })).status).toBe(200);
    expect((await call("get", "/api/manage/shop", a.owner)).body.shop.hours[0].opensAt).toBe(540);
    hours[0].closesAt = 100; // closes before it opens
    expect((await call("put", "/api/manage/hours", a.owner, { hours })).status).toBe(400);
  });

  test("the owner can turn off a service and reset a barber's password", async () => {
    await call("patch", `/api/manage/services/${a.beard.id}`, a.owner, { active: false });
    expect((await request(app).get("/api/shops/shop-a")).body.shop.services).toHaveLength(1);
    await call("patch", `/api/manage/barbers/${a.barber.id}`, a.owner, { newPassword: "fresh-password" });
    const login = await request(app).post("/api/auth/login").send({ phone: a.barberUser.phone, password: "fresh-password" });
    expect(login.status).toBe(200);
  });
});

test("shop search works by name or city", async () => {
  const search = async (text) => (await request(app).get("/api/shops").query({ search: text })).body.shops.length;
  expect(await search("shop-a")).toBe(1);
  expect(await search("DELHI")).toBe(2);
  expect(await search("nothing")).toBe(0);
});

test("time off in the past is refused with a clear message", async () => {
  const off = { barberId: a.barber.id, startsAt: "2020-01-01T07:30:00.000Z", endsAt: "2020-01-01T08:30:00.000Z" };
  const res = await call("post", "/api/manage/time-off", a.owner, off);
  expect(res.status).toBe(400);
  expect(res.body.error).toContain("already over");
});
