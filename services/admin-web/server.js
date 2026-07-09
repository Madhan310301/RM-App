const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 4100;

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "admin-web" });
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Admin web running at http://localhost:${PORT}`);
});
