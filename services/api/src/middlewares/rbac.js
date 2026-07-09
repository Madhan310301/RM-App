function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.fail(403, "Forbidden", {});
    }
    return next();
  };
}

module.exports = { requireRole };
