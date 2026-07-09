const { Router } = require("express");
const { resetDemo, getDemoSummary } = require("../controllers/demoController");

const router = Router();

router.get("/demo/reset", resetDemo);
router.post("/demo/reset", resetDemo);
router.get("/demo/summary", getDemoSummary);

module.exports = router;
