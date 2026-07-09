const { asyncHandler } = require("../utils/asyncHandler");
const orderService = require("../services/orderService");
const { getIO } = require("../utils/socket");

const createOrder = asyncHandler(async (req, res) => {
  const order = orderService.createOrder(req.user, req.body);

  // Broadcast new order to all connected admin dashboards
  const io = getIO();
  if (io) {
    io.emit("new_order", {
      id: order.id,
      userId: order.userId,
      orderItems: order.orderItems,
      totalPrice: order.totalPrice,
      orderStatus: order.orderStatus,
      paymentMethod: order.paymentMethod,
      deliveryType: order.deliveryType,
      deliveryAddress: order.deliveryAddress,
      createdAt: order.createdAt
    });
    console.log(`[SOCKET] Broadcasted new_order id=${order.id}`);
  }

  res.status(201).success("Order created", { order });
});

const listOrders = asyncHandler(async (req, res) => {
  const orders = orderService.listOrders(req.user);
  res.success("Orders fetched", orders);
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const status = req.body.orderStatus || req.body.status;
  const order = orderService.updateOrderStatus(req.params.id, status, req.user);
  res.success("Order status updated", order);
});

module.exports = { createOrder, listOrders, updateOrderStatus };
