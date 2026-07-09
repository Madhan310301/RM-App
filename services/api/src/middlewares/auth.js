const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../config/constants");

function requireAuth(req, res, next) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) {
    return res.fail(401, "Authorization token required", {});
  }

  const token = auth.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (_error) {
    return res.fail(401, "Invalid or expired token", {});
  }
}

module.exports = { requireAuth };
