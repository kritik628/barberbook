// Measures the REAL numbers for the README and resume. Uses the test database.
// Run: npm run measure
require("../tests/env");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { io: connect } = require("socket.io-client");
const migrate = require("../prisma/migrate");
const app = require("../src/app");
const { startSocket } = require("../src/socket");
const { prisma, resetDb, makeUser, makeShop, tomorrowAt } = require("../tests/helpers");
const { dateToIst, istToDate, addMinutes } = require("../src/lib/time");

const PEOPLE = 30;
const ROUNDS = 20;
const VIEWERS = 20;

const percentile = (list, p) => [...list].sort((x, y) => x - y)[Math.ceil((p / 100) * list.length) - 1];
const show = (list) => `median ${percentile(list, 50).toFixed(0)} ms, 95th percentile ${percentile(list, 95).toFixed(0)} ms`;

function countEndpoints() {
  const folder = path.join(__dirname, "../src/routes");
  const code = fs.readdirSync(folder).map((f) => fs.readFileSync(path.join(folder, f), "utf8")).join("\n");
  return code.match(/^router\.(get|post|put|patch|delete)\(/gm).length + 1; // + /api/health in app.js
}

// The beginner's way: "SELECT to check, then INSERT", with no lock and no database rule.
async function naiveWay(pool) {
  let total = 0;
  for (let round = 0; round < ROUNDS; round++) {
    await pool.query(`DROP TABLE IF EXISTS naive_booking; CREATE TABLE naive_booking (slot int)`);
    await Promise.all(
      Array.from({ length: PEOPLE }, async () => {
        const { rowCount } = await pool.query("SELECT 1 FROM naive_booking WHERE slot = 1");
        if (rowCount === 0) await pool.query("INSERT INTO naive_booking VALUES (1)");
      })
    );
    total += (await pool.query("SELECT 1 FROM naive_booking")).rowCount;
  }
  await pool.query("DROP TABLE naive_booking");
  return total / ROUNDS;
}

// Only the database rule, without our row lock.
async function onlyConstraint(pool, s) {
  const count = { inserted: 0, conflict: 0, deadlock: 0, other: 0 };
  for (let round = 0; round < ROUNDS; round++) {
    await prisma.booking.deleteMany();
    await Promise.all(
      Array.from({ length: PEOPLE }, () =>
        pool
          .query(
            `INSERT INTO "Booking" ("shopId","barberId","serviceId","customerName","customerPhone","startsAt","endsAt","priceInr")
             VALUES ($1,$2,$3,'X','',$4,$5,1)`,
            [s.shop.id, s.barber.id, s.haircut.id, tomorrowAt(11), tomorrowAt(11, 30)]
          )
          .then(() => count.inserted++)
          .catch((err) => count[{ "23P01": "conflict", "40P01": "deadlock" }[err.code] ?? "other"]++)
      )
    );
  }
  return count;
}

async function main() {
  await migrate(process.env.DATABASE_URL);
  await resetDb();
  const s = await makeShop();
  const people = await Promise.all(Array.from({ length: PEOPLE }, () => makeUser()));
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: PEOPLE });
  await Promise.all(Array.from({ length: PEOPLE }, () => pool.query("SELECT pg_sleep(0.05)"))); // open connections

  const server = http.createServer(app);
  const io = startSocket(server);
  await new Promise((done) => server.listen(0, done));
  const url = `http://localhost:${server.address().port}`;
  const book = async (user, startsAt, serviceId = s.haircut.id) => {
    const res = await fetch(`${url}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: user.auth },
      body: JSON.stringify({ shopId: s.shop.id, barberId: s.barber.id, serviceId, startsAt }),
    });
    await res.text();
    return res.status;
  };

  const naive = await naiveWay(pool);
  const constraint = await onlyConstraint(pool, s);

  // Our real API: 30 people, same slot, 20 rounds
  const statuses = {};
  const raceTimes = [];
  let perfectRounds = 0;
  for (let round = 0; round < ROUNDS; round++) {
    await prisma.booking.deleteMany();
    const start = performance.now();
    const codes = await Promise.all(people.map((p) => book(p, tomorrowAt(11))));
    raceTimes.push(performance.now() - start);
    codes.forEach((c) => (statuses[c] = (statuses[c] ?? 0) + 1));
    if (codes.filter((c) => c === 201).length === 1 && codes.filter((c) => c === 409).length === PEOPLE - 1) perfectRounds++;
  }

  // Live updates: from "customer presses Book" to "other people's screens are told"
  await prisma.booking.deleteMany();
  const viewers = await Promise.all(
    Array.from({ length: VIEWERS }, async () => {
      const client = connect(url, { transports: ["websocket"] });
      await new Promise((done) => client.on("connect", done));
      client.emit("watch-shop", s.shop.id);
      return client;
    })
  );
  await new Promise((done) => setTimeout(done, 300));
  const latencies = [];
  for (let i = 0; i < 60; i++) {
    const day = dateToIst(addMinutes(new Date(), (1 + Math.floor(i / 20)) * 1440)).date;
    const startsAt = istToDate(day, 600 + (i % 20) * 15).toISOString();
    const start = performance.now();
    const heard = viewers.map((v) => new Promise((done) => v.once("slots-changed", () => done(latencies.push(performance.now() - start)))));
    const status = await book(people[Math.floor(i / 2)], startsAt, s.beard.id);
    if (status !== 201) throw new Error(`Booking ${i} failed with ${status}`);
    await Promise.all(heard);
  }

  console.log(`
================ REAL NUMBERS ================
Computer:            ${os.cpus()[0].model.trim()}, ${os.cpus().length} cores, Node ${process.version}
API endpoints:       ${countEndpoints()}

${PEOPLE} people book the same slot at once, repeated ${ROUNDS} times:
  No protection:     ${naive.toFixed(1)} bookings for ONE slot on average (should be 1!)
  Database rule only: ${JSON.stringify(constraint)}
  BarberBook API:    ${perfectRounds} of ${ROUNDS} rounds gave exactly 1 success and ${PEOPLE - 1} conflicts
                     all answers: ${JSON.stringify(statuses)}
                     time for all ${PEOPLE} answers: ${show(raceTimes)}

Live update, from pressing Book until ${VIEWERS} other screens are told (${latencies.length} measurements):
                     ${show(latencies)}
==============================================`);

  viewers.forEach((v) => v.close());
  await pool.end();
  await io.close();
  await prisma.$disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
