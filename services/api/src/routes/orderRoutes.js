const { Router } = require("express");
const { requireAuth } = require("../middlewares/auth");
const { requireRole } = require("../middlewares/rbac");
const { validateBody } = require("../middlewares/validate");
const { createOrderSchema, updateOrderStatusSchema } = require("../validators/schemas");
const { createOrder, listOrders, updateOrderStatus } = require("../controllers/orderController");

const router = Router();

router.post("/orders", requireAuth, validateBody(createOrderSchema), createOrder);
router.get("/orders", requireAuth, listOrders);
router.patch("/orders/:id", requireAuth, requireRole("admin"), updateOrderStatus);

module.exports = router;
