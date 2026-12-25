// Live updates. Each shop has its own "room". When a booking changes,
// everyone looking at that shop is told to reload the free slots.
const { Server } = require("socket.io");
const { dateToIst } = require("./lib/time");

let io = null;

function startSocket(httpServer) {
  io = new Server(httpServer);
  io.on("connection", (socket) => {
    socket.on("watch-shop", (shopId) => {
      if (Number.isInteger(shopId)) socket.join(`shop:${shopId}`);
    });
    socket.on("unwatch-shop", (shopId) => {
      if (Number.isInteger(shopId)) socket.leave(`shop:${shopId}`);
    });
  });
  return io;
}

// The message has no names or phone numbers, because anyone can listen to it.
function announceChange({ shopId, barberId, startsAt }) {
  if (!io) return;
  io.to(`shop:${shopId}`).emit("slots-changed", {
    shopId,
    barberId,
    date: dateToIst(startsAt).date,
  });
}

module.exports = { startSocket, announceChange };
