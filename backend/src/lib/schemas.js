// Rules for the data people send us. Zod rejects anything that does not match.
const { z } = require("zod");

const id = z.coerce.number().int().positive();
const phone = z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number");
const password = z.string().min(8, "Password needs at least 8 characters").max(72);
const name = z.string().trim().min(2, "Name is too short").max(60);
const date = z.iso.date("Date must look like 2026-12-28");
const minutes = z.number().int().min(0).max(1440);

const shopFields = {
  shopName: z.string().trim().min(2, "Shop name is too short").max(80),
  address: z.string().trim().min(5, "Address is too short").max(200),
  city: z.string().trim().min(2, "City is too short").max(60),
};

module.exports = {
  idParam: z.object({ id }),

  register: z.object({ name, phone, password }),
  registerShop: z.object({ name, phone, password, ...shopFields }),
  login: z.object({ phone, password: z.string().min(1).max(72) }),
  changePassword: z.object({ currentPassword: z.string().min(1).max(72), newPassword: password }),

  shopSearch: z.object({ search: z.string().trim().max(60).default("") }),
  availability: z.object({ barberId: id, serviceId: id, date }),

  createBooking: z.object({
    shopId: id,
    barberId: id,
    serviceId: id,
    startsAt: z.iso.datetime(),
    paymentMode: z.enum(["AT_SHOP", "ONLINE"]).default("AT_SHOP"),
  }),
  walkIn: z.object({
    barberId: id,
    serviceId: id,
    startsAt: z.iso.datetime(),
    customerName: name,
    customerPhone: phone.or(z.literal("")).default(""),
  }),
  bookingStatus: z.object({ status: z.enum(["COMPLETED", "NO_SHOW", "CANCELLED"]) }),
  dayQuery: z.object({ date }),

  paymentOrder: z.object({ bookingId: id }),
  paymentVerify: z.object({
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
  }),

  updateShop: z
    .object({
      name: shopFields.shopName,
      address: shopFields.address,
      city: shopFields.city,
      phone,
      onlinePayments: z.boolean(),
    })
    .partial(),
  hours: z.object({
    hours: z
      .array(
        z
          .object({ weekday: z.number().int().min(0).max(6), opensAt: minutes, closesAt: minutes, closed: z.boolean() })
          .refine((h) => h.closed || h.closesAt > h.opensAt, "Closing time must be after opening time")
      )
      .length(7)
      .refine((list) => new Set(list.map((h) => h.weekday)).size === 7, "Each weekday must appear once"),
  }),
  createService: z.object({
    name,
    priceInr: z.number().int().min(1).max(100000),
    durationMin: z.number().int().min(15).max(240).multipleOf(15, "Duration must be 15, 30, 45... minutes"),
  }),
  updateService: z
    .object({
      name,
      priceInr: z.number().int().min(1).max(100000),
      durationMin: z.number().int().min(15).max(240).multipleOf(15, "Duration must be 15, 30, 45... minutes"),
      active: z.boolean(),
    })
    .partial(),
  createBarber: z.object({ name, phone, password }),
  updateBarber: z.object({ name, active: z.boolean(), newPassword: password }).partial(),
  timeOff: z
    .object({
      barberId: id,
      startsAt: z.iso.datetime(),
      endsAt: z.iso.datetime(),
      reason: z.string().trim().max(100).default(""),
    })
    .refine((t) => new Date(t.endsAt) > new Date(t.startsAt), "End must be after start"),

  shopStatus: z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) }),
};
