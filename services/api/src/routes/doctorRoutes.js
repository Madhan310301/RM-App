const { Router } = require("express");
const { requireAuth } = require("../middlewares/auth");
const { requireRole } = require("../middlewares/rbac");
const { getDoctorStatus, updateDoctor } = require("../controllers/doctorController");
const router = Router();

// Admin routes
router.get("/doctor-status", requireAuth, requireRole("admin"), getDoctorStatus);
router.put("/doctor-status", requireAuth, requireRole("admin"), updateDoctor);

module.exports = router;
