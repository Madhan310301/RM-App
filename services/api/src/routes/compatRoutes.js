/**
 * Compatibility routes — provides the URL namespace the admin-web and
 * customer-web frontends actually call (/admin/*, /public/*, /customer/*).
 */
const { Router } = require("express");
const { requireAuth } = require("../middlewares/auth");
const { requireRole } = require("../middlewares/rbac");
const { readDb, writeDb } = require("../utils/fileDb");
const { makeId } = require("../utils/id");
const { upload } = require("../config/upload");
const { parseInventoryUpload } = require("../services/inventoryService");
const authService = require("../services/authService");
const { asyncHandler } = require("../utils/asyncHandler");
const { validateBody } = require("../middlewares/validate");
const { requestOtpSchema, verifyOtpSchema, loginSchema } = require("../validators/schemas");

const router = Router();

// ─── helpers ──────────────────────────────────────────────────────────────────

function buildDoctorResponse(db) {
  const d = db.doctorStatus || {};
  return {
    doctorName: d.doctorName || "Dr. Ravi Kumar",
    specialty: d.specialty || "",
    timings: d.timings || "",
    active: d.active === true || d.status === "active",
    updatedAt: d.updatedAt || new Date().toISOString()
  };
}

function normMed(b) {
  return {
    id: b.id || makeId("med"),
    name: String(b.name || b.medicineName || "").trim(),
    composition: b.composition || "",
    manufacturer: b.manufacturer || "Unknown",
    category: b.category || "General",
    supplier: b.supplier || "",
    storageLocation: b.storageLocation || "",
    branch: b.branch || "Thirupapuliyur",
    imageUrl: b.imageUrl || "",
    price: Number(b.price || 0),
    discountPrice: Number(b.discountPrice !== undefined ? b.discountPrice : (b.price || 0)),
    stockQuantity: Number(b.stockQuantity || b.qty || 0),
    requiresPrescription: ["true", "yes", "1", true].includes(b.requiresPrescription),
    createdAt: b.createdAt || new Date().toISOString()
  };
}

// ─── AUTHENTICATION ────────────────────────────────────────────────────────────

// Middleware to force a role onto request body before validation
function forceRole(role) {
  return (req, _res, next) => {
    req.body = {
      ...(req.body || {}),
      role
    };
    next();
  };
}

// Customer OTP-based authentication
router.post(
  "/auth/customer/request-otp",
  validateBody(requestOtpSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.requestCustomerOtp(req.body);
    res.success("OTP sent", result);
  })
);

router.post(
  "/auth/customer/verify-otp",
  validateBody(verifyOtpSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.verifyCustomerOtp(req.body);
    res.success("OTP verified", result);
  })
);

// Admin login
router.post(
  "/auth/admin/login",
  forceRole("admin"),
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    // Return both 'admin' and 'user' keys for backward compatibility
    const data = {
      ...result,
      admin: result.user || result.admin
    };
    res.success("Login successful", data);
  })
);

// Customer login (alternative to OTP flow)
router.post(
  "/auth/customer/login",
  forceRole("customer"),
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    res.success("Login successful", result);
  })
);

// ─── ADMIN — medicines ─────────────────────────────────────────────────────────

router.get("/admin/medicines", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const q = String(req.query.q || "").trim().toLowerCase();
  const list = q
    ? db.medicines.filter((m) =>
        [m.name, m.composition, m.manufacturer, m.category]
          .some((x) => String(x || "").toLowerCase().includes(q))
      )
    : db.medicines;
  res.success("Medicines", list);
});

router.post("/admin/medicines", requireAuth, requireRole("admin"), (req, res) => {
  if (!String(req.body.name || req.body.medicineName || "").trim()) {
    return res.fail(400, "Medicine name is required", {});
  }
  const db = readDb();
  const medicine = normMed(req.body);
  db.medicines.push(medicine);
  writeDb(db);
  res.status(201).success("Medicine created", medicine);
});

router.put("/admin/medicines/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const med = db.medicines.find((m) => m.id === req.params.id);
  if (!med) return res.fail(404, "Medicine not found", {});
  const fields = [
    "name", "manufacturer", "composition", "category", "price",
    "discountPrice", "requiresPrescription", "stockQuantity",
    "branch", "supplier", "storageLocation", "imageUrl"
  ];
  fields.forEach((field) => {
    if (req.body[field] !== undefined) {
      if (field === "price" || field === "discountPrice" || field === "stockQuantity") {
        med[field] = Number(req.body[field]);
      } else if (field === "requiresPrescription") {
        med[field] = ["true", "yes", "1", true].includes(req.body[field]);
      } else {
        med[field] = req.body[field];
      }
    }
  });
  writeDb(db);
  res.success("Medicine updated", med);
});

router.delete("/admin/medicines/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const idx = db.medicines.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.fail(404, "Medicine not found", {});
  db.medicines.splice(idx, 1);
  writeDb(db);
  res.success("Medicine deleted", {});
});

// ─── PUBLIC — medicines ────────────────────────────────────────────────────────

router.get("/public/medicines", (req, res) => {
  const db = readDb();
  const q = String(req.query.q || "").trim().toLowerCase().replace(/\s+/g, " ");
  const list = q
    ? db.medicines.filter((m) =>
        [m.name, m.composition, m.manufacturer, m.supplier, m.category]
          .some((x) => String(x || "").toLowerCase().includes(q))
      )
    : db.medicines;
  res.success("Medicines", list);
});

router.get("/public/categories", (req, res) => {
  const db = readDb();
  const cats = [...new Set((db.medicines || []).map((m) => m.category))].filter(Boolean).sort();
  res.success("Categories", cats);
});

router.get("/public/stores", (req, res) => {
  const db = readDb();
  res.success("Stores", db.stores || []);
});

router.get("/public/health-services", (req, res) => {
  const db = readDb();
  // Return all services from seed, filtered by active flag
  const services = (db.healthServices || []).filter((s) => s.active !== false);
  res.success("Health Services", services);
});

// ─── ADMIN — images ────────────────────────────────────────────────────────────

router.post("/admin/upload-image", requireAuth, requireRole("admin"), upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.fail(400, "No image file provided", {});
  }
  const fileUrl = `http://localhost:4000/uploads/${req.file.filename}`;
  res.success("Image uploaded successfully", { url: fileUrl });
});

// ─── ADMIN — banners ───────────────────────────────────────────────────────────

router.get("/admin/banners", requireAuth, requireRole("admin"), (req, res) => {
  res.success("Banners", (readDb().banners || []));
});

router.post("/admin/banners", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const b = req.body;
  const banner = {
    id: makeId("banner"),
    title: b.title || "",
    image_url: b.imageUrl || b.image_url || "",
    imageUrl: b.imageUrl || b.image_url || "",
    description: b.description || "",
    expiry: b.expiryDate || b.expiry || null,
    expiryDate: b.expiryDate || b.expiry || null,
    created_at: new Date().toISOString()
  };
  db.banners.push(banner);
  writeDb(db);
  res.status(201).success("Banner created", banner);
});

router.delete("/admin/banners/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const idx = (db.banners || []).findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.fail(404, "Banner not found", {});
  db.banners.splice(idx, 1);
  writeDb(db);
  res.success("Banner deleted", {});
});

// ─── PUBLIC — banners ──────────────────────────────────────────────────────────

router.get("/public/banners", (req, res) => {
  const db = readDb();
  const now = Date.now();
  const rows = (db.banners || []).filter(
    (b) => !b.expiry || new Date(b.expiry).getTime() >= now
  );
  res.success("Banners", rows);
});

// ─── ADMIN — prescriptions ─────────────────────────────────────────────────────

router.get("/admin/prescriptions", requireAuth, requireRole("admin"), (req, res) => {
  res.success("Prescriptions", (readDb().prescriptions || []));
});

router.patch("/admin/prescriptions/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const row = (db.prescriptions || []).find((p) => p.id === req.params.id);
  if (!row) return res.fail(404, "Prescription not found", {});
  row.status = req.body.status;
  row.verified_by = req.user.sub;
  row.verified_at = new Date().toISOString();

  // Reject linked orders if prescription is rejected
  if (row.status === "rejected") {
    const linkedOrders = (db.orders || []).filter(
      (o) => o.prescriptionId === req.params.id || o.prescription_id === req.params.id
    );
    linkedOrders.forEach((order) => {
      order.orderStatus = "rejected";
      order.status = "rejected";
      order.updatedAt = new Date().toISOString();
      order.updatedBy = req.user.sub;
      console.log(`[ORDER] Auto-rejected linked order ${order.id} due to prescription rejection`);
    });
  }

  writeDb(db);
  res.success("Prescription updated", row);
});

// ─── ADMIN — orders ────────────────────────────────────────────────────────────

router.get("/admin/orders", requireAuth, requireRole("admin"), (req, res) => {
  res.success("Orders", (readDb().orders || []));
});

router.patch("/admin/orders/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const order = (db.orders || []).find((o) => o.id === req.params.id);
  if (!order) return res.fail(404, "Order not found", {});
  const newStatus = req.body.orderStatus || req.body.status;
  if (newStatus) order.orderStatus = newStatus;
  order.updatedAt = new Date().toISOString();

  // Auto-update linked prescription status
  if (order.prescriptionId || order.prescription_id) {
    const rxId = order.prescriptionId || order.prescription_id;
    const rx = (db.prescriptions || []).find((p) => p.id === rxId);
    if (rx) {
      if (newStatus === "delivered" || newStatus === "preparing") {
        rx.status = "approved";
        rx.verified_by = req.user.sub;
        rx.verified_at = new Date().toISOString();
        console.log(`[PRESCRIPTION] Auto-approved prescription ${rx.id} because order ${order.id} is ${newStatus}`);
      } else if (newStatus === "rejected") {
        rx.status = "rejected";
        rx.verified_by = req.user.sub;
        rx.verified_at = new Date().toISOString();
        console.log(`[PRESCRIPTION] Auto-rejected prescription ${rx.id} because order ${order.id} is rejected`);
      }
    }
  }

  writeDb(db);
  res.success("Order updated", order);
});

// ─── CUSTOMER — orders ─────────────────────────────────────────────────────────

router.get("/customer/orders", requireAuth, (req, res) => {
  const db = readDb();
  const orders = (db.orders || []).filter(
    (o) => o.userId === req.user.sub || o.user_id === req.user.sub
  );
  res.success("Orders", orders);
});

router.post("/customer/orders", requireAuth, (req, res) => {
  const db = readDb();
  const b = req.body;
  const items = Array.isArray(b.items) ? b.items : [];

  let totalPrice = 0;
  const orderItems = items.map((it) => {
    const medicine = db.medicines.find((m) => m.id === it.medicineId);
    const qty = Number(it.quantity || 1);
    const unitPrice = medicine ? medicine.discountPrice : Number(it.price || 0);
    totalPrice += unitPrice * qty;
    return {
      medicineId: it.medicineId || it.id,
      medicineName: medicine ? medicine.name : (it.medicineName || "Unknown"),
      quantity: qty,
      unitPrice: unitPrice,
      requiresPrescription: medicine ? medicine.requiresPrescription : false
    };
  });

  // Check prescription requirement
  const hasRxItem = orderItems.some((i) => i.requiresPrescription);
  const isRxOnlyOrder = items.length === 0 && b.prescriptionId;
  const hasValidPrescription = (db.prescriptions || []).some(
    (p) => (p.userId === req.user.sub || p.user_id === req.user.sub) && (p.status === "approved" || p.status === "pending")
  ) || !!b.prescriptionId;

  if ((hasRxItem && !hasValidPrescription) || (!isRxOnlyOrder && items.length === 0)) {
    console.warn(`[WARNING] Missing prescription: Order contains prescription-required items, but user ${req.user.sub} has no uploaded prescriptions.`);
    return res.fail(400, "Cart is empty or missing a required prescription.", {});
  }

  const orderStatus = (hasRxItem || isRxOnlyOrder) ? "pending_verification" : "confirmed";

  // Auto-link latest prescription if not explicitly provided
  let linkedPrescriptionId = b.prescriptionId || null;
  if (hasRxItem && !linkedPrescriptionId) {
    const userPrescriptions = (db.prescriptions || [])
      .filter((p) => p.userId === req.user.sub || p.user_id === req.user.sub);
    if (userPrescriptions.length > 0) {
      // Sort by date descending (latest first)
      userPrescriptions.sort((a, b) => new Date(b.created_at || b.uploadedAt || 0) - new Date(a.created_at || a.uploadedAt || 0));
      linkedPrescriptionId = userPrescriptions[0].id;
      console.log(`[ORDER] Auto-linked prescription ${linkedPrescriptionId} to order`);
    } else {
      console.warn(`[WARNING] Missing prescription: Order contains prescription-required items, but user ${req.user.sub} has no uploaded prescriptions.`);
    }
  }

  const order = {
    id: makeId("order"),
    userId: req.user.sub,
    user_id: req.user.sub,
    prescriptionId: linkedPrescriptionId,
    prescription_id: linkedPrescriptionId,
    orderItems,
    items: orderItems,
    orderStatus,
    paymentMethod: b.paymentMethod || "COD",
    paymentStatus: b.paymentMethod === "COD" ? "pending" : "paid",
    deliveryAddress: b.deliveryAddress || "",
    deliveryArea: b.deliveryArea || "Local",
    totalPrice,
    createdAt: new Date().toISOString()
  };
  db.orders.push(order);
  writeDb(db);

  try {
    const { getIO } = require("../utils/socket");
    const io = getIO();
    if (io) {
      io.emit("new_order", {
        id: order.id,
        userId: order.userId,
        orderItems: order.orderItems,
        totalPrice: order.totalPrice,
        orderStatus: order.orderStatus,
        paymentMethod: order.paymentMethod,
        deliveryType: order.deliveryArea,
        createdAt: order.createdAt
      });
      console.log(`[SOCKET] Broadcasted new_order from compatRoutes id=${order.id}`);
    }
  } catch(e) { console.error("Error emitting socket:", e); }
  res.status(201).success("Order created", order);
});

// ─── CUSTOMER — prescriptions ──────────────────────────────────────────────────

router.post(
  "/customer/prescriptions",
  requireAuth,
  upload.fields([{ name: "file", maxCount: 1 }, { name: "cameraFile", maxCount: 1 }]),
  (req, res) => {
    const file = (req.files && req.files["file"]) ? req.files["file"][0] : 
                 (req.files && req.files["cameraFile"]) ? req.files["cameraFile"][0] : null;

    if (!file) return res.fail(400, "Prescription file is required", {});
    const db = readDb();
    const prescription = {
      id: makeId("rx"),
      user_id: req.user.sub,
      file_url: `/uploads/${file.filename}`,
      image_url: `/uploads/${file.filename}`,
      medicineName: req.body.medicineName || "",
      notes: req.body.notes || "",
      status: "pending",
      verified_by: null,
      created_at: new Date().toISOString()
    };
    db.prescriptions.push(prescription);
    writeDb(db);
    res.status(201).success("Prescription uploaded", prescription);
  }
);

// ─── ADMIN — stock ─────────────────────────────────────────────────────────────

router.post("/admin/stock/update", requireAuth, requireRole("admin"), (req, res) => {
  const b = req.body;
  const name = String(b.medicineName || b.name || "").trim();
  if (!name) return res.fail(400, "medicineName is required", {});

  const db = readDb();
  let medicine = db.medicines.find((m) => m.name.toLowerCase() === name.toLowerCase());

  if (!medicine) {
    medicine = normMed({ ...b, name });
    db.medicines.push(medicine);
  } else {
    // Additive Stock Entry logic
    const qtyToAdd = Number(b.stockQuantity || b.qty || 0);
    const isOverride = b.overrideStock === true || b.overrideStock === "true";

    if (isOverride) {
      medicine.stockQuantity = qtyToAdd;
    } else {
      medicine.stockQuantity = (medicine.stockQuantity || 0) + qtyToAdd;
    }

    // Optional updates
    if (b.composition) medicine.composition = b.composition;
    if (b.manufacturer) medicine.manufacturer = b.manufacturer;
    if (b.category) medicine.category = b.category;
    if (b.price !== undefined) medicine.price = Number(b.price);
    if (b.discountPrice !== undefined) medicine.discountPrice = Number(b.discountPrice);
    if (b.requiresPrescription !== undefined) {
      medicine.requiresPrescription = ["true", "yes", "1", true].includes(b.requiresPrescription);
    }
    medicine.updatedAt = new Date().toISOString();
  }

  writeDb(db);
  res.success("Stock updated", medicine);
});

router.post(
  "/admin/stock/parse-bill-pdf",
  requireAuth,
  requireRole("admin"),
  upload.single("file"),
  async (req, res) => {
    if (!req.file) return res.fail(400, "File is required", {});
    const demoFallback = [
      {
        medicineName: "Sample Medicine",
        manufacturer: "Demo Pharma",
        composition: "Demo compound",
        category: "General",
        price: 50,
        discountPrice: 45,
        stockQuantity: 10,
        requiresPrescription: false
      }
    ];
    try {
      const parsed = await parseInventoryUpload(req.file);
      const items = (parsed.rows || []).map((r) => ({
        medicineName: r.name || r.medicineName || r.medicine_name || "",
        manufacturer: r.manufacturer || "Unknown",
        composition: r.composition || "",
        category: r.category || "General",
        price: Number(r.retail_price || r.price || 0),
        discountPrice: Number(r.retail_price || r.discountPrice || r.price || 0),
        stockQuantity: Number(r.quantity || r.stockQuantity || 0),
        requiresPrescription: Boolean(r.requires_prescription || r.requiresPrescription)
      }));
      res.success("Bill parsed", { items: items.length ? items : demoFallback });
    } catch (_err) {
      res.success("Bill parsed (demo)", { items: demoFallback });
    }
  }
);

router.post("/admin/stock/scan", requireAuth, requireRole("admin"), (req, res) => {
  const ocrText = String(req.body.ocrText || "").trim();
  if (!ocrText) return res.success("Empty text", { medicineName: "", manufacturer: "", stockQuantity: 1 });

  // Basic Heuristic for Bill Extraction
  const lines = ocrText.split(/\n/).map(l => l.trim()).filter(Boolean);
  
  // Try to find a line that looks like a medicine name (first word or first line after headers)
  let nameCandidate = lines[0] || "Unknown";
  let qtyCandidate = 1;

  // Regex to find quantity patterns like "x10", "10nos", "Qty: 5"
  const qtyMatch = ocrText.match(/(?:qty|quantity|x|nos)[:\s]*(\d+)/i);
  if (qtyMatch) qtyCandidate = parseInt(qtyMatch[1], 10);

  // If the first line is very short and matches noise (e.g., date, shop name), use second line
  if (nameCandidate.length < 3 || nameCandidate.toLowerCase().includes("bill") || nameCandidate.toLowerCase().includes("invoice")) {
    nameCandidate = lines[1] || nameCandidate;
  }

  res.success("Scan result", {
    medicineName: nameCandidate.split(",")[0].trim(), // Remove commas/dosage from name
    manufacturer: "Detected from Bill",
    stockQuantity: qtyCandidate,
    composition: ""
  });
});

// ─── PUBLIC — doctor status ────────────────────────────────────────────────────

router.get("/public/doctor-status", (req, res) => {
  const db = readDb();
  res.success("Doctor status", buildDoctorResponse(db));
});

// ─── ADMIN — doctor status ─────────────────────────────────────────────────────

router.get("/admin/doctor-status", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  res.success("Doctor status", buildDoctorResponse(db));
});

router.put("/admin/doctor-status", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  db.doctorStatus = {
    doctorName: req.body.doctorName || (db.doctorStatus || {}).doctorName || "In-house Doctor",
    specialty: req.body.specialty || (db.doctorStatus || {}).specialty || "",
    timings: req.body.timings || (db.doctorStatus || {}).timings || "",
    active: ["true", true].includes(req.body.active),
    updatedAt: new Date().toISOString()
  };
  writeDb(db);
  res.success("Doctor status updated", db.doctorStatus);
});

// ─── ADMIN — health services ──────────────────────────────────────────────────

router.get("/admin/health-services", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  res.success("Health Services", db.healthServices || []);
});

router.post("/admin/health-services", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  if (!db.healthServices) db.healthServices = [];
  const b = req.body;
  const svc = {
    id: makeId("hs"),
    title: b.title || "New Service",
    description: b.description || "",
    price: b.price || "Free",
    icon: b.icon || "❤️",
    availableAt: b.availableAt || "In-store",
    expiryDate: b.expiryDate || "",
    active: ["true", true].includes(b.active) || false
  };
  db.healthServices.push(svc);
  writeDb(db);
  res.status(201).success("Service created", svc);
});

router.put("/admin/health-services/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  if (!db.healthServices) db.healthServices = [];
  const svc = db.healthServices.find((s) => s.id === req.params.id);
  if (!svc) return res.fail(404, "Service not found", {});
  const fields = ["title", "description", "price", "icon", "active", "availableAt", "expiryDate"];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) svc[f] = req.body[f];
  });
  writeDb(db);
  res.success("Service updated", svc);
});

router.delete("/admin/health-services/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  if (!db.healthServices) db.healthServices = [];
  const idx = db.healthServices.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.fail(404, "Service not found", {});
  db.healthServices.splice(idx, 1);
  writeDb(db);
  res.success("Service deleted", {});
});
// ─── ADMIN — medicine history ────────────────────────────────────────────────

router.get("/admin/medicine-history", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const search = (req.query.q || "").toLowerCase().trim();
  if (!search) return res.success("Medicine History", []);

  const history = {};
  (db.orders || []).forEach(order => {
    (order.items || order.orderItems || []).forEach(item => {
      const name = (item.medicineName || item.name || "").toLowerCase();
      if (name.includes(search)) {
        const userId = order.userId || order.user_id || "Unknown";
        if (!history[userId]) {
          history[userId] = { userId, count: 0, lastOrder: order.createdAt };
        }
        history[userId].count += (item.quantity || 1);
        if (new Date(order.createdAt) > new Date(history[userId].lastOrder)) {
          history[userId].lastOrder = order.createdAt;
        }
      }
    });
  });

  const results = Object.values(history).map(h => {
    const u = (db.users || []).find(u => u.id === h.userId);
    return {
      userId: h.userId,
      name: u ? u.name : "Guest",
      phone: u ? u.phone : "",
      quantityOrdered: h.count,
      lastOrderDate: h.lastOrder
    };
  });

  res.success("Medicine History", results.sort((a,b) => b.quantityOrdered - a.quantityOrdered));
});

// ─── ADMIN — customers ───────────────────────────────────────────────────────

router.get("/admin/customers", requireAuth, requireRole("admin"), (req, res) => {
  const db = readDb();
  const search = (req.query.q || "").toLowerCase().trim();
  
  let customers = (db.users || []).filter(u => u.role !== "admin").map(u => {
    const userOrders = (db.orders || []).filter(o => o.userId === u.id || o.user_id === u.id);
    const sortedOrders = userOrders.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    const latestOrder = sortedOrders[0];
    return {
      id: u.id,
      name: u.name || "Guest Customer",
      phone: u.phone,
      address: u.address || (latestOrder ? (latestOrder.deliveryAddress || "N/A") : "N/A"),
      totalOrders: userOrders.length,
      lastOrderDate: latestOrder ? latestOrder.createdAt : null
    };
  });

  if (search) {
    customers = customers.filter(c => (c.name || "").toLowerCase().includes(search) || (c.phone || "").includes(search));
  }
  
  res.success("Customers", customers.sort((a,b) => b.totalOrders - a.totalOrders));
});

module.exports = router;

