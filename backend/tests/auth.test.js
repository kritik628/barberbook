const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const { prisma, PASSWORD, resetDb, makeUser, makeShop } = require("./helpers");

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const person = { name: "Aman", phone: "9876543210", password: "password123" };
const me = (token) => request(app).get("/api/auth/me").set("Authorization", token);

test("a customer can register and use the token", async () => {
  const res = await request(app).post("/api/auth/register").send(person);
  expect(res.status).toBe(201);
  expect(res.body.user.role).toBe("CUSTOMER");
  expect((await me(`Bearer ${res.body.token}`)).body.user.phone).toBe(person.phone);
});

test("nobody can make themselves admin while registering", async () => {
  const res = await request(app).post("/api/auth/register").send({ ...person, role: "PLATFORM_ADMIN" });
  expect(res.body.user.role).toBe("CUSTOMER");
});

test("the password is stored as a hash and never sent back", async () => {
  const res = await request(app).post("/api/auth/register").send(person);
  const user = await prisma.user.findUnique({ where: { phone: person.phone } });
  expect(user.passwordHash).not.toContain(person.password);
  expect(JSON.stringify(res.body)).not.toContain("passwordHash");
});

test("the same phone cannot register twice", async () => {
  await request(app).post("/api/auth/register").send(person);
  expect((await request(app).post("/api/auth/register").send(person)).status).toBe(409);
});

test("bad phone numbers and short passwords are rejected", async () => {
  expect((await request(app).post("/api/auth/register").send({ ...person, phone: "12345" })).status).toBe(400);
  expect((await request(app).post("/api/auth/register").send({ ...person, password: "short" })).status).toBe(400);
});

test("login works with the right password only", async () => {
  const user = await makeUser();
  const login = (password) => request(app).post("/api/auth/login").send({ phone: user.phone, password });
  expect((await login(PASSWORD)).status).toBe(200);
  expect((await login("wrong-password")).status).toBe(401);
});

test("missing, fake and expired tokens are rejected", async () => {
  const user = await makeUser();
  const fake = jwt.sign({ userId: user.id }, "some-other-secret");
  const expired = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: -10 });
  expect((await request(app).get("/api/auth/me")).status).toBe(401);
  expect((await me(`Bearer ${fake}`)).status).toBe(401);
  expect((await me(`Bearer ${expired}`)).status).toBe(401);
});

test("a new shop starts as PENDING and is hidden from customers", async () => {
  const res = await request(app)
    .post("/api/auth/register-shop")
    .send({ ...person, shopName: "Royal Cuts!", address: "12 Main Road", city: "Delhi" });
  expect(res.status).toBe(201);
  expect(res.body.user).toMatchObject({ role: "SHOP_OWNER", shop: { slug: "royal-cuts", status: "PENDING" } });
  expect((await request(app).get("/api/shops/royal-cuts")).status).toBe(404);
});

test("two shops with the same name get different links", async () => {
  const shop = { shopName: "Royal Cuts", address: "12 Main Road", city: "Delhi" };
  await request(app).post("/api/auth/register-shop").send({ ...person, ...shop });
  const second = await request(app).post("/api/auth/register-shop").send({ ...person, ...shop, phone: "9876543211" });
  expect(second.body.user.shop.slug).toBe("royal-cuts-2");
});

test("changing the password needs the current password", async () => {
  const user = await makeUser();
  const change = (currentPassword) =>
    request(app).post("/api/auth/change-password").set("Authorization", user.auth).send({ currentPassword, newPassword: "new-password-1" });
  expect((await change("wrong")).status).toBe(400);
  expect((await change(PASSWORD)).status).toBe(200);
  expect((await request(app).post("/api/auth/login").send({ phone: user.phone, password: "new-password-1" })).status).toBe(200);
});

test("a barber who was turned off is locked out immediately", async () => {
  const { barber, barberUser } = await makeShop();
  expect((await me(barberUser.auth)).status).toBe(200);
  await prisma.barber.update({ where: { id: barber.id }, data: { active: false } });
  expect((await me(barberUser.auth)).status).toBe(403);
});
