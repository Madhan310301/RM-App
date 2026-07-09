const { Router } = require("express");
const { upload } = require("../config/upload");
const { requireAuth } = require("../middlewares/auth");
const { requireRole } = require("../middlewares/rbac");
const { uploadBill, uploadFile, getInventory, updateStock } = require("../controllers/inventoryController");

const router = Router();

router.post("/inventory/upload-bill", requireAuth, requireRole("admin"), upload.single("file"), uploadBill);
router.post("/inventory/upload-file", requireAuth, requireRole("admin"), upload.single("file"), uploadFile);
router.get("/inventory", requireAuth, requireRole("admin"), getInventory);
router.post("/stock/update", requireAuth, requireRole("admin"), updateStock);

module.exports = router;
