const { Router } = require("express");
const { listMedicines, getMedicineById } = require("../controllers/medicineController");
const { requireAuth } = require("../middlewares/auth");
const { requireRole } = require("../middlewares/rbac");

const router = Router();

router.get("/medicines", requireAuth, requireRole("admin"), listMedicines);
router.get("/medicines/:id", requireAuth, requireRole("admin"), getMedicineById);

module.exports = router;
