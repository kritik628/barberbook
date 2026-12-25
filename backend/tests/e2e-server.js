// Starts a fresh copy of the app for the Playwright browser tests.
require("./env");
process.env.PORT = "4100";
process.env.SEED_DEMO = "true";
process.env.ADMIN_PHONE = "9999999999";
process.env.ADMIN_PASSWORD = "admin-pass-123";

const { execFileSync } = require("child_process");
const path = require("path");

async function main() {
  await require("../prisma/migrate")(process.env.DATABASE_URL);
  await require("./helpers").resetDb();
  execFileSync(process.execPath, [path.join(__dirname, "../prisma/setup.js")], { stdio: "inherit" });
  require("../src/server");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
