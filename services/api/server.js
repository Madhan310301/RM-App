require("dotenv").config();

const http = require("http");
const { Server } = require("socket.io");
const { createApp } = require("./src/app");
const { connectMongoIfConfigured } = require("./src/config/db");
const { setIO } = require("./src/utils/socket");

const PORT = Number(process.env.PORT || 4000);

async function bootstrap() {
  await connectMongoIfConfigured();

  const app = createApp();

  // Create HTTP server from Express app (needed for socket.io)
  const httpServer = http.createServer(app);

  // Attach Socket.IO to the HTTP server
  const io = new Server(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] }
  });

  // Store io globally so controllers can access it
  setIO(io);

  // Socket.IO connection handler
  io.on("connection", (socket) => {
    console.log(`[SOCKET] Admin connected: ${socket.id}`);

    socket.on("disconnect", () => {
      console.log(`[SOCKET] Admin disconnected: ${socket.id}`);
    });
  });

  // Use httpServer.listen instead of app.listen
  httpServer.listen(PORT, () => {
    console.log(`API service running at http://localhost:${PORT}`);
    console.log(`WebSocket server ready on same port`);
  });
}

bootstrap().catch((error) => {
  console.error("Failed to start API:", error.message);
  process.exit(1);
});
