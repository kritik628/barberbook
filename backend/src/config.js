// All settings come from environment variables (the .env file on your laptop,
// the "Environment" page on Render). Nothing secret is written in the code.
require("dotenv").config({ quiet: true });

const config = {
  isTest: process.env.NODE_ENV === "test",
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
};

if (!config.databaseUrl) throw new Error("DATABASE_URL is missing. Check your .env file.");
if (!config.jwtSecret || config.jwtSecret.length < 32) {
  throw new Error("JWT_SECRET is missing or shorter than 32 characters. Check your .env file.");
}

module.exports = config;
