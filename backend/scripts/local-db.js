// Runs a real PostgreSQL on your own laptop. No separate installation needed.
// Start it with "npm run db:local" and keep that terminal open while you work.
const fs = require("fs");
const path = require("path");

async function main() {
  const { default: EmbeddedPostgres } = await import("embedded-postgres");
  const databaseDir = path.join(__dirname, "../.local-db");
  const postgres = new EmbeddedPostgres({
    databaseDir,
    user: "postgres",
    password: "postgres",
    port: 5433,
    persistent: true, // keep the data when we stop
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
    onError: (message) => message && console.error(String(message)),
  });

  const isNew = !fs.existsSync(path.join(databaseDir, "PG_VERSION"));
  if (isNew) await postgres.initialise();
  await postgres.start();
  if (isNew) {
    await postgres.createDatabase("barberbook");
    await postgres.createDatabase("barberbook_test");
  }
  console.log("Local database is running on port 5433. Keep this window open. Press Ctrl+C to stop.");

  const stop = async () => {
    await postgres.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((err) => {
  console.error("Could not start the local database:", err);
  process.exit(1);
});
