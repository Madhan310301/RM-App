const { Router } = require("express");
const { upload } = require("../config/upload");
const { requireAuth } = require("../middlewares/auth");
const { requireRole } = require("../middlewares/rbac");
const { validateBody } = require("../middlewares/validate");
const { approvePrescriptionSchema } = require("../validators/schemas");
const {
  uploadPrescription,
  listPrescriptions,
  approvePrescription
} = require("../controllers/prescriptionController");

const router = Router();

router.post("/prescriptions/upload", requireAuth, requireRole("customer"), upload.single("file"), uploadPrescription);
router.get("/prescriptions", requireAuth, requireRole("admin"), listPrescriptions);
router.patch("/prescriptions/:id", requireAuth, requireRole("admin"), approvePrescription);

module.exports = router;
