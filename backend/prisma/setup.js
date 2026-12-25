// Creates the first platform admin and (if SEED_DEMO is "true") a demo shop.
// Safe to run again and again: it skips whatever already exists.
const bcrypt = require("bcryptjs");
const prisma = require("../src/db");

const DEMO_PASSWORD = "demo12345";

async function createAdmin() {
  const { ADMIN_PHONE: phone, ADMIN_PASSWORD: password } = process.env;
  if (!phone || !password) return console.log("No ADMIN_PHONE / ADMIN_PASSWORD given, skipping admin");
  if (await prisma.user.findFirst({ where: { role: "PLATFORM_ADMIN" } })) return;
  if (password.length < 8) throw new Error("ADMIN_PASSWORD needs at least 8 characters");
  await prisma.user.create({
    data: { name: "Platform Admin", phone, passwordHash: await bcrypt.hash(password, 10), role: "PLATFORM_ADMIN" },
  });
  console.log("Platform admin created");
}

async function createDemoShop() {
  if (await prisma.shop.findUnique({ where: { slug: "demo-shop" } })) return;
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: "Demo Shop",
        slug: "demo-shop",
        address: "Sample address for testing",
        city: "Delhi",
        phone: "6000000001",
        status: "ACTIVE",
        onlinePayments: true,
        hours: { create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt: 600, closesAt: 1200 })) },
        services: {
          create: [
            { name: "Haircut", priceInr: 300, durationMin: 30 },
            { name: "Beard trim", priceInr: 150, durationMin: 15 },
            { name: "Haircut + beard", priceInr: 400, durationMin: 45 },
          ],
        },
      },
    });
    const person = (name, phone, role, shopId) => tx.user.create({ data: { name, phone, passwordHash, role, shopId } });
    const owner = await person("Demo Owner", "6000000001", "SHOP_OWNER", shop.id);
    const barber = await person("Ravi", "6000000002", "BARBER", shop.id);
    await person("Demo Customer", "6000000003", "CUSTOMER", null);
    await tx.barber.createMany({
      data: [
        { shopId: shop.id, userId: barber.id, name: "Ravi" },
        { shopId: shop.id, userId: owner.id, name: "Imran" },
      ],
    });
  });
  console.log("Demo shop created");
}

async function main() {
  await createAdmin();
  if (process.env.SEED_DEMO === "true") await createDemoShop();
}

main()
  .catch((err) => {
    console.error("Setup failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
