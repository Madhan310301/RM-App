const { Router } = require("express");
const { requireAuth } = require("../middlewares/auth");
const { requireRole } = require("../middlewares/rbac");
const { validateBody } = require("../middlewares/validate");
const { addBannerSchema } = require("../validators/schemas");
const { listBanners, addBanner, deleteBanner } = require("../controllers/bannerController");

const router = Router();

router.get("/banners", listBanners);
router.post("/banners", requireAuth, requireRole("admin"), validateBody(addBannerSchema), addBanner);
router.delete("/banners/:id", requireAuth, requireRole("admin"), deleteBanner);

module.exports = router;
