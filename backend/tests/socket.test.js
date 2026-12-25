const http = require("http");
const request = require("supertest");
const { io: connect } = require("socket.io-client");
const app = require("../src/app");
const { startSocket } = require("../src/socket");
const { prisma, resetDb, makeUser, makeShop, tomorrow, tomorrowAt } = require("./helpers");

let server, io, url;
const clients = [];
beforeAll(async () => {
  await resetDb();
  server = http.createServer(app);
  io = startSocket(server);
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}`;
});
afterAll(async () => {
  clients.forEach((c) => c.close());
  await io.close();
  await prisma.$disconnect();
});

async function watcher(shopId) {
  const client = connect(url, { transports: ["websocket"] });
  clients.push(client);
  client.received = [];
  client.on("slots-changed", (message) => client.received.push(message));
  await new Promise((done) => client.on("connect", done));
  client.emit("watch-shop", shopId);
  await new Promise((done) => setTimeout(done, 100));
  return client;
}

test("people watching the shop hear about a booking, other shops do not", async () => {
  const a = await makeShop("shop-a");
  const b = await makeShop("shop-b");
  const customer = await makeUser();
  const [watchingA, watchingB] = [await watcher(a.shop.id), await watcher(b.shop.id)];

  await request(url)
    .post("/api/bookings")
    .set("Authorization", customer.auth)
    .send({ shopId: a.shop.id, barberId: a.barber.id, serviceId: a.haircut.id, startsAt: tomorrowAt(11) })
    .expect(201);
  await new Promise((done) => setTimeout(done, 200));

  // The message also proves that no name or phone number is sent.
  expect(watchingA.received).toEqual([{ shopId: a.shop.id, barberId: a.barber.id, date: tomorrow() }]);
  expect(watchingB.received).toEqual([]);
});
