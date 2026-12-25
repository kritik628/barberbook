// Puts the whole API together. (server.js starts it. Tests use it directly.)
const path = require("path");
const fs = require("fs");
const express = require("express");
const helmet = require("helmet");
const prisma = require("./db");
const errorHandler = require("./middleware/errorHandler");

const app = express();
app.set("trust proxy", 1); // Render puts one proxy in front of us

// Security headers. Only our own scripts and Razorpay's checkout may run.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", "https://checkout.razorpay.com"],
        frameSrc: ["https://api.razorpay.com", "https://checkout.razorpay.com"],
        connectSrc: ["'self'", "https://*.razorpay.com"],
        imgSrc: ["'self'", "data:", "https://*.razorpay.com"],
        upgradeInsecureRequests: null, // so it also works on http://localhost
      },
    },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  })
);

// The Razorpay webhook needs the untouched body, so this line comes before express.json().
app.use("/api/payments/webhook", express.raw({ type: "*/*", limit: "200kb" }));
app.use(express.json({ limit: "50kb" }));

app.get("/api/health", async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/shops", require("./routes/shops"));
app.use("/api/bookings", require("./routes/bookings"));
app.use("/api/payments", require("./routes/payments"));
app.use("/api/manage", require("./routes/manage"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api", (req, res) => res.status(404).json({ error: "No such API address" }));

// In production the same server also sends the built React app.
const frontend = path.join(__dirname, "../../frontend/dist");
if (fs.existsSync(frontend)) {
  app.use(express.static(frontend));
  app.get("/{*any}", (req, res) => res.sendFile(path.join(frontend, "index.html")));
}

app.use(errorHandler);

module.exports = app;
