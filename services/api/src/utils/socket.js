/**
 * Shared Socket.IO instance — accessible from any controller/service.
 * 
 * Usage:
 *   const { getIO } = require("./utils/socket");
 *   getIO().emit("new_order", orderData);
 */

let io = null;

function setIO(ioInstance) {
  io = ioInstance;
}

function getIO() {
  return io;
}

module.exports = { setIO, getIO };
