const { Router } = require("express");
const { login, requestCustomerOtp, verifyCustomerOtp } = require("../controllers/authController");
const { validateBody } = require("../middlewares/validate");
const { loginSchema, requestOtpSchema, verifyOtpSchema } = require("../validators/schemas");

const router = Router();

function forceRole(role) {
	return (req, _res, next) => {
		req.body = {
			...(req.body || {}),
			role
		};
		next();
	};
}

router.post("/login", forceRole("admin"), validateBody(loginSchema), login);
router.post("/auth/admin/login", forceRole("admin"), validateBody(loginSchema), login);
router.post("/auth/customer/login", forceRole("customer"), validateBody(loginSchema), login);
router.post("/auth/customer/request-otp", validateBody(requestOtpSchema), requestCustomerOtp);
router.post("/auth/customer/verify-otp", validateBody(verifyOtpSchema), verifyCustomerOtp);

module.exports = router;
