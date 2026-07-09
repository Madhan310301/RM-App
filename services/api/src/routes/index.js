const { Router } = require("express");
const authRoutes = require("./authRoutes");
const compatRoutes = require("./compatRoutes");
const medicineRoutes = require("./medicineRoutes");
const inventoryRoutes = require("./inventoryRoutes");
const prescriptionRoutes = require("./prescriptionRoutes");
const orderRoutes = require("./orderRoutes");
const doctorRoutes = require("./doctorRoutes");
const bannerRoutes = require("./bannerRoutes");
const demoRoutes = require("./demoRoutes");
const publicRoutes = require("./publicRoutes");
const { health } = require("../controllers/healthController");

const router = Router();

router.get("/health", health);
router.use("/admin", authRoutes);
router.use("/admin", medicineRoutes);
router.use("/admin", inventoryRoutes);
router.use("/admin", prescriptionRoutes);
router.use("/admin", orderRoutes);
router.use("/admin", doctorRoutes);
router.use("/admin", bannerRoutes);
router.use("/admin", demoRoutes);
router.use("/public", publicRoutes);
router.use(compatRoutes); // fallback for /public and /customer

module.exports = router;
