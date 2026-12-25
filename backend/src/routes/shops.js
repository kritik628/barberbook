// Public pages: anyone can look at shops and free slots without logging in.
const express = require("express");
const prisma = require("../db");
const schemas = require("../lib/schemas");
const { AppError } = require("../lib/errors");
const validate = require("../middleware/validate");
const { getSlots } = require("../services/availability");
const { paymentsEnabled } = require("../services/payments");

const router = express.Router();

async function findActiveShop(slug, include) {
  const shop = await prisma.shop.findFirst({ where: { slug, status: "ACTIVE" }, include });
  if (!shop) throw new AppError(404, "Shop not found");
  return shop;
}

router.get("/", validate(schemas.shopSearch, "query"), async (req, res) => {
  const contains = { contains: req.input.search, mode: "insensitive" };
  const shops = await prisma.shop.findMany({
    where: { status: "ACTIVE", OR: [{ name: contains }, { city: contains }, { address: contains }] },
    select: { id: true, name: true, slug: true, address: true, city: true },
    orderBy: { name: "asc" },
    take: 50,
  });
  res.json({ shops });
});

router.get("/:slug", async (req, res) => {
  const shop = await findActiveShop(req.params.slug, {
    services: { where: { active: true }, orderBy: { priceInr: "asc" }, select: { id: true, name: true, priceInr: true, durationMin: true } },
    barbers: { where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
    hours: { orderBy: { weekday: "asc" }, select: { weekday: true, opensAt: true, closesAt: true, closed: true } },
  });
  res.json({ shop: { ...shop, onlinePayments: shop.onlinePayments && paymentsEnabled() } });
});

router.get("/:slug/availability", validate(schemas.availability, "query"), async (req, res) => {
  const shop = await findActiveShop(req.params.slug);
  const slots = await getSlots(prisma, { shopId: shop.id, ...req.input });
  res.json({ slots });
});

module.exports = router;
