// Small helpers so that the tests stay short and easy to read.
const bcrypt = require("bcryptjs");
const prisma = require("../src/db");
const { createToken } = require("../src/middleware/auth");
const { dateToIst, istToDate, addMinutes } = require("../src/lib/time");

const PASSWORD = "password123";
const passwordHash = bcrypt.hashSync(PASSWORD, 4);
let nextPhone = 7000000000;

async function resetDb() {
  const [{ name }] = await prisma.$queryRaw`SELECT current_database()::text AS name`;
  if (!name.includes("test")) throw new Error(`Refusing to clear "${name}": it is not a test database`);
  await prisma.$executeRawUnsafe(
    `TRUNCATE "Shop", "User", "Barber", "Service", "ShopHours", "TimeOff", "Booking", "Payment", "WebhookEvent" RESTART IDENTITY CASCADE`
  );
}

async function makeUser(role = "CUSTOMER", shopId = null, name = "Test Person") {
  const user = await prisma.user.create({
    data: { name, phone: String(nextPhone++), passwordHash, role, shopId },
  });
  return { ...user, auth: `Bearer ${createToken(user)}` };
}

// A ready shop: owner, two barbers, two services, open every day 10:00 to 20:00
async function makeShop(slug = "shop-a", extra = {}) {
  const shop = await prisma.shop.create({
    data: {
      name: slug,
      slug,
      address: "1 Test Road",
      city: "Delhi",
      phone: "9000000000",
      status: "ACTIVE",
      onlinePayments: true,
      hours: { create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt: 600, closesAt: 1200 })) },
      ...extra,
    },
  });
  const owner = await makeUser("SHOP_OWNER", shop.id);
  const barberUser = await makeUser("BARBER", shop.id);
  const barber = await prisma.barber.create({ data: { shopId: shop.id, userId: barberUser.id, name: "Ravi" } });
  const barber2 = await prisma.barber.create({ data: { shopId: shop.id, name: "Imran" } });
  const haircut = await prisma.service.create({ data: { shopId: shop.id, name: "Haircut", priceInr: 300, durationMin: 30 } });
  const beard = await prisma.service.create({ data: { shopId: shop.id, name: "Beard", priceInr: 150, durationMin: 15 } });
  return { shop, owner, barberUser, barber, barber2, haircut, beard };
}

// Tomorrow's date in India, and an exact time on it
const tomorrow = () => dateToIst(addMinutes(new Date(), 24 * 60)).date;
const tomorrowAt = (hour, minute = 0) => istToDate(tomorrow(), hour * 60 + minute).toISOString();

module.exports = { prisma, PASSWORD, resetDb, makeUser, makeShop, tomorrow, tomorrowAt };
