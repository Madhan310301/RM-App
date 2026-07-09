const { asyncHandler } = require("../utils/asyncHandler");
const authService = require("../services/authService");

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  res.success("Login successful", result);
});

const requestCustomerOtp = asyncHandler(async (req, res) => {
  const result = await authService.requestCustomerOtp(req.body);
  res.success("OTP sent", result);
});

const verifyCustomerOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyCustomerOtp(req.body);
  res.success("OTP verified", result);
});

module.exports = { login, requestCustomerOtp, verifyCustomerOtp };
