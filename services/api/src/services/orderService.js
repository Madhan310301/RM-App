const { readDb, writeDb } = require("../utils/fileDb");
const { makeId } = require("../utils/id");
const { SINGLE_BRANCH_ID } = require("../config/constants");

function resolveOrderItems(db, items, deliveryType, userId) {
  const itemsResolved = [];
  let total = 0;

  for (const item of items) {
    const medId = item.medicineId || item.medicine_id;
    const medicine = db.medicines.find((m) => m.id === medId);
    if (!medicine) {
      throw Object.assign(new Error(`Medicine not found: ${medId}`), { status: 400 });
    }

    const qty = Number(item.quantity || item.qty || 1);
    const branchId = medicine.branch || SINGLE_BRANCH_ID;

    // Stock check
    const stock = db.inventory.find((inv) => inv.medicine_id === medicine.id && inv.branch_id === branchId);
    if (!stock || stock.quantity < qty) {
      throw Object.assign(new Error(`Insufficient stock for ${medicine.name} in selected branch`), { status: 400 });
    }

    // Schedule-H rule
    if (deliveryType === "outside" && medicine.is_schedule_h) {
      throw Object.assign(new Error(`Schedule-H medicine cannot be shipped outside: ${medicine.name}`), { status: 400 });
    }

    // Prescription rule
    if (medicine.requires_prescription) {
      const hasApprovedRx = db.prescriptions.some(
        (p) => p.user_id === userId && p.status === "approved"
      );
      if (!hasApprovedRx) {
        throw Object.assign(new Error(`Prescription approval required for ${medicine.name}`), { status: 400 });
      }
    }

    const unitPrice = Number(medicine.discountPrice || medicine.retail_price || 0);
    total += unitPrice * qty;

    itemsResolved.push({
      medicineId: medicine.id,
      medicineName: medicine.name,
      quantity: qty,
      branchId,
      unitPrice
    });
  }

  return { itemsResolved, total };
}

function createOrder(user, payload) {
  const db = readDb();
  const itemsRaw = payload.items || payload.medicines || [];
  const deliveryType = payload.deliveryType || payload.delivery_type || "local";
  
  const { itemsResolved, total } = resolveOrderItems(db, itemsRaw, deliveryType, user.sub);

  // Deduct stock atomically in current file transaction.
  for (const item of itemsResolved) {
    const inv = db.inventory.find((x) => x.medicine_id === item.medicineId && x.branch_id === item.branchId);
    if (inv) { // Ensure inventory item exists before deducting
      inv.quantity -= item.quantity;
      inv.updated_at = new Date().toISOString();
    }
  }

  const order = {
    id: makeId("order"),
    userId: user.sub,
    orderItems: itemsResolved,
    totalPrice: total,
    orderStatus: "confirmed", // Default for admin-web visibility
    paymentMethod: payload.paymentMethod || "COD",
    deliveryType,
    deliveryAddress: payload.deliveryAddress || payload.delivery_address || "",
    createdAt: new Date().toISOString()
  };

  db.orders.push(order);
  writeDb(db);
  console.log(`[ORDER] created id=${order.id} user=${user.sub} status=${order.orderStatus}`);
  return order;
}

function listOrders(user) {
  const db = readDb();
  let orders = db.orders;

  if (user.role !== "admin") {
    orders = orders.filter((o) => o.userId === user.sub);
  }

  // Map to admin dashboard expected fields
  return orders.map(order => ({
    id: order.id,
    userId: order.userId,
    orderItems: order.orderItems,
    totalPrice: order.totalPrice,
    orderStatus: order.orderStatus,
    paymentMethod: order.paymentMethod,
    deliveryType: order.deliveryType,
    deliveryAddress: order.deliveryAddress,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt || order.createdAt, // Use createdAt if updatedAt is missing
    updatedBy: order.updatedBy || order.userId // Use userId if updatedBy is missing
  }));
}

function updateOrderStatus(orderId, nextStatus, actor) {
  const db = readDb();
  const order = db.orders.find((row) => row.id === orderId);
  if (!order) {
    throw Object.assign(new Error("Order not found"), { status: 404 });
  }

  const allowedTransitions = {
    confirmed: ["approved", "cancelled"], // New initial status
    approved: ["out_for_delivery", "cancelled"],
    out_for_delivery: ["delivered"],
    delivered: []
  };

  // Allow admin to bypass strict transitions
  if (actor.role !== "admin") {
    if (order.orderStatus === nextStatus) {
      return order;
    }

    const allowed = allowedTransitions[order.orderStatus] || [];
    if (!allowed.includes(nextStatus)) {
      throw Object.assign(
        new Error(`Invalid status transition: ${order.orderStatus} -> ${nextStatus}`),
        { status: 400 }
      );
    }
  }

  order.orderStatus = nextStatus;
  order.status = nextStatus; // legacy field for backward compatibility
  order.updatedAt = new Date().toISOString();
  order.updatedBy = actor.sub;

  // Auto-update linked prescription status
  if (order.prescriptionId || order.prescription_id) {
    const rxId = order.prescriptionId || order.prescription_id;
    const rx = (db.prescriptions || []).find((p) => p.id === rxId);
    if (rx) {
      if (nextStatus === "delivered" || nextStatus === "preparing") {
        rx.status = "approved";
        rx.verified_by = actor.sub;
        rx.verified_at = new Date().toISOString();
        console.log(`[PRESCRIPTION] Auto-approved prescription ${rx.id} because order ${order.id} is ${nextStatus}`);
      } else if (nextStatus === "rejected") {
        rx.status = "rejected";
        rx.verified_by = actor.sub;
        rx.verified_at = new Date().toISOString();
        console.log(`[PRESCRIPTION] Auto-rejected prescription ${rx.id} because order ${order.id} is rejected`);
      }
    }
  }

  writeDb(db);
  console.log(`[ORDER] status-updated id=${order.id} by=${actor.sub} status=${order.orderStatus}`);
  return order;
}

module.exports = {
  createOrder,
  listOrders,
  updateOrderStatus
};
