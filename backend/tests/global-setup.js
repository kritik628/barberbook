module.exports = async () => {
  require("./env");
  await require("../prisma/migrate")(process.env.DATABASE_URL);
};
