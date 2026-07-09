function requestLogger(req, res, next) {
  const startedAt = Date.now();
  const route = `${req.method} ${req.originalUrl}`;
  console.log(`[REQ] ${route}`);

  res.on("finish", () => {
    const tookMs = Date.now() - startedAt;
    console.log(`[RES] ${route} -> ${res.statusCode} (${tookMs}ms)`);
  });

  next();
}

module.exports = { requestLogger };