const { Router } = require("express");
const { getDoctorStatus } = require("../controllers/doctorController");

const router = Router();

router.get("/doctor-status", getDoctorStatus);

module.exports = router;
