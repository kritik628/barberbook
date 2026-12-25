// The platform admin approves or suspends shops.
const express = require("express");
const prisma = require("../db");
const schemas = require("../lib/schemas");
const { AppError } = require("../lib/errors");
const validate = require("../middleware/validate");
const { requireLogin, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(requireLogin, requireRole("PLATFORM_ADMIN"));

router.get("/shops", async (req, res) => {
  const shops = await prisma.shop.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { bookings: true, barbers: true } } },
  });
  res.json({ shops });
});

router.patch(
  "/shops/:id/status",
  validate(schemas.idParam, "params"),
  validate(schemas.shopStatus),
  async (req, res) => {
    const { id, status } = req.input;
    if (!(await prisma.shop.findUnique({ where: { id } }))) throw new AppError(404, "Shop not found");
    res.json({ shop: await prisma.shop.update({ where: { id }, data: { status } }) });
  }
);

router.get("/stats", async (req, res) => {
  const [shops, customers, bookings, completed] = await Promise.all([
    prisma.shop.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: "COMPLETED" } }),
  ]);
  res.json({ shops, customers, bookings, completed });
});

module.exports = router;
