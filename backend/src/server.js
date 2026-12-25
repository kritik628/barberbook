const http = require("http");
const app = require("./app");
const config = require("./config");
const { startSocket } = require("./socket");
const { cleanUp } = require("./services/bookings");

const server = http.createServer(app);
startSocket(server);

server.listen(config.port, () => {
  console.log(`BarberBook is running on http://localhost:${config.port}`);
});

cleanUp(); // holds that ran out while the server was off

// Render sends SIGTERM before it replaces the server with a new version.
process.on("SIGTERM", () => process.exit(0));
