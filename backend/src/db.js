// One shared connection to the database for the whole app.
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const config = require("./config");

const adapter = new PrismaPg({ connectionString: config.databaseUrl, max: 10 });

const prisma = new PrismaClient({
  adapter,
  // If many people book at once, wait for a free connection instead of failing.
  transactionOptions: { maxWait: 10000, timeout: 15000 },
});

module.exports = prisma;
