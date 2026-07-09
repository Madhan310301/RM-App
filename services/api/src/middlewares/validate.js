function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.fail(400, "Validation failed", {
        issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
      });
    }
    req.body = parsed.data;
    return next();
  };
}

module.exports = { validateBody };
