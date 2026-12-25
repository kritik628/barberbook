// Creates or updates the database tables.
// It runs every migration.sql file once, in order, and remembers which ones ran.
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
require("dotenv").config({ quiet: true });

async function migrate(connectionString = process.env.DATABASE_URL) {
  const folder = path.join(__dirname, "migrations");
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query("SELECT pg_advisory_lock(20262027)"); // only one migrator at a time
    await client.query(`CREATE TABLE IF NOT EXISTS "_applied_migrations" (name text PRIMARY KEY, at timestamptz DEFAULT now())`);
    const { rows } = await client.query(`SELECT name FROM "_applied_migrations"`);
    const done = new Set(rows.map((r) => r.name));

    for (const name of fs.readdirSync(folder).sort()) {
      const file = path.join(folder, name, "migration.sql");
      if (done.has(name) || !fs.existsSync(file)) continue;
      await client.query("BEGIN");
      try {
        await client.query(fs.readFileSync(file, "utf8"));
        await client.query(`INSERT INTO "_applied_migrations" (name) VALUES ($1)`, [name]);
        await client.query("COMMIT");
        console.log(`Applied ${name}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }
    console.log("Database tables are ready");
  } finally {
    await client.end();
  }
}

module.exports = migrate;

if (require.main === module) {
  migrate().catch((err) => {
    console.error("Migration failed:", err.message);
    process.exit(1);
  });
}
