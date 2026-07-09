const express = require("express");
const cors = require("cors");
const path = require("path");

const apiRoutes = require("./routes");
const { notFoundHandler, errorHandler } = require("./middlewares/errorHandler");
const { responseFormatter } = require("./middlewares/responseFormatter");
const { requestLogger } = require("./middlewares/requestLogger");

function createApp() {
  const app = express();

  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(responseFormatter);
  app.use(requestLogger);
  app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

  app.use("/api", apiRoutes);

  // Friendly root route to redirect or guide users who hit port 4000
  app.get("/", (req, res) => {
    res.send(`
      <html>
        <head><title>Raghavendra Medicals API</title></head>
        <body style="font-family: sans-serif; text-align: center; padding: 50px;">
          <h1>✅ API is Running Successfully!</h1>
          <p>This is the backend server. To view the applications, please use the following links:</p>
          <div style="margin-top: 30px;">
            <a href="http://localhost:4200" style="display: inline-block; padding: 15px 25px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; margin: 10px;">🛍️ Go to Customer App</a>
            <a href="http://localhost:4100" style="display: inline-block; padding: 15px 25px; background: #28a745; color: white; text-decoration: none; border-radius: 5px; margin: 10px;">⚙️ Go to Admin Dashboard</a>
          </div>
        </body>
      </html>
    `);
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
