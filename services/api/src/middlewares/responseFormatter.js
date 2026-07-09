function responseFormatter(req, res, next) {
  res.success = (message = "OK", data = {}) => {
    return res.json({
      success: true,
      message,
      data
    });
  };

  res.fail = (statusCode = 400, message = "Request failed", data = {}) => {
    return res.status(statusCode).json({
      success: false,
      message,
      data
    });
  };

  return next();
}

module.exports = { responseFormatter };
