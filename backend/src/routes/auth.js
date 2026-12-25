const express = require("express");
const bcrypt = require("bcryptjs");
const { rateLimit } = require("express-rate-limit");
const config = require("../config");
const prisma = require("../db");
const schemas = require("../lib/schemas");
const { AppError } = require("../lib/errors");
const validate = require("../middleware/validate");
const { createToken, requireLogin } = require("../middleware/auth");

const router = express.Router();

// Stops someone from guessing passwords thousands of times.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skip: () => config.isTest,
  message: { error: "Too many attempts. Please try again after 15 minutes" },
});

// What we send to the browser. The password hash is never included.
function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    role: user.role,
    shopId: user.shopId,
    barberId: user.barber?.id ?? null,
    shop: user.shop ? { id: user.shop.id, name: user.shop.name, slug: user.shop.slug, status: user.shop.status } : null,
  };
}

async function checkPhoneIsNew(phone) {
  if (await prisma.user.findUnique({ where: { phone } })) {
    throw new AppError(409, "This phone number already has an account. Please log in");
  }
}

// "Royal Cuts!" -> "royal-cuts", or "royal-cuts-2" if that is taken
async function makeSlug(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "shop";
  let slug = base;
  for (let n = 2; await prisma.shop.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
  return slug;
}

router.post("/register", limiter, validate(schemas.register), async (req, res) => {
  const { name, phone, password } = req.input;
  await checkPhoneIsNew(phone);
  const user = await prisma.user.create({
    data: { name, phone, passwordHash: await bcrypt.hash(password, 10) }, // role is CUSTOMER by default
  });
  res.status(201).json({ token: createToken(user), user: publicUser(user) });
});

// A barber shop signs up. It stays PENDING until the platform admin approves it.
router.post("/register-shop", limiter, validate(schemas.registerShop), async (req, res) => {
  const { name, phone, password, shopName, address, city } = req.input;
  await checkPhoneIsNew(phone);
  const slug = await makeSlug(shopName);
  const passwordHash = await bcrypt.hash(password, 10);

  // One transaction: either everything is created, or nothing is.
  const user = await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: shopName,
        slug,
        address,
        city,
        phone,
        hours: {
          create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt: 600, closesAt: 1200 })),
        },
      },
    });
    const owner = await tx.user.create({
      data: { name, phone, passwordHash, role: "SHOP_OWNER", shopId: shop.id },
    });
    // Most owners cut hair too, so the owner is also added as a barber.
    await tx.barber.create({ data: { shopId: shop.id, userId: owner.id, name } });
    return tx.user.findUnique({ where: { id: owner.id }, include: { shop: true, barber: true } });
  });
  res.status(201).json({ token: createToken(user), user: publicUser(user) });
});

router.post("/login", limiter, validate(schemas.login), async (req, res) => {
  const { phone, password } = req.input;
  const user = await prisma.user.findUnique({ where: { phone }, include: { shop: true, barber: true } });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  // Same message for both cases, so nobody can find out which numbers have accounts.
  if (!ok) throw new AppError(401, "Wrong phone number or password");
  res.json({ token: createToken(user), user: publicUser(user) });
});

router.get("/me", requireLogin, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post("/change-password", limiter, requireLogin, validate(schemas.changePassword), async (req, res) => {
  const { currentPassword, newPassword } = req.input;
  if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) {
    throw new AppError(400, "Current password is wrong");
  }
  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
  });
  res.json({ ok: true });
});

module.exports = router;
