const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 4000;
const DB_PATH = path.join(__dirname, "data", "db.json");
const uploadsDir = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const safeOriginal = file.originalname.replace(/\s+/g, "-");
    cb(null, `${Date.now()}-${safeOriginal}`);
  }
});

const upload = multer({ storage });

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(uploadsDir));
app.use(express.static(path.join(__dirname, "public")));

function readDb() {
  const raw = fs.readFileSync(DB_PATH, "utf8");
  return JSON.parse(raw);
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function getBearerToken(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return null;
  return auth.slice(7);
}

function parseSimpleToken(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  return { role: parts[0], id: parts[1] };
}

function requireAdmin(req, res, next) {
  const token = getBearerToken(req);
  const parsed = parseSimpleToken(token);
  if (!parsed || parsed.role !== "admin") {
    return res.status(401).json({ message: "Admin authorization required" });
  }
  req.adminId = parsed.id;
  return next();
}

function requireCustomer(req, res, next) {
  const token = getBearerToken(req);
  const parsed = parseSimpleToken(token);
  if (!parsed || parsed.role !== "customer") {
    return res.status(401).json({ message: "Customer authorization required" });
  }
  req.userId = parsed.id;
  return next();
}

// ── Health check ──
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "Raghavendra Medicals" });
});

// ── Customer Auth ──
app.post("/api/auth/customer/request-otp", (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ message: "Phone is required" });
  return res.json({ message: "OTP sent (demo mode)", otp: "123456" });
});

app.post("/api/auth/customer/verify-otp", (req, res) => {
  const { phone, otp, name, address } = req.body;
  if (!phone || !otp || otp !== "123456") {
    return res.status(400).json({ message: "Invalid OTP" });
  }
  const db = readDb();
  let user = db.users.find((u) => u.phone === phone);
  if (!user) {
    user = {
      id: makeId("user"),
      phone,
      name: name || "Guest Customer",
      address: address || "Not provided",
      createdAt: new Date().toISOString()
    };
    db.users.push(user);
    writeDb(db);
  }
  const token = `customer.${user.id}`;
  return res.json({ token, user });
});

// ── Admin Auth ──
app.post("/api/auth/admin/login", (req, res) => {
  const { username, password } = req.body;
  const db = readDb();
  const admin = db.admins.find(
    (a) => a.username === username && a.password === password
  );
  if (!admin) return res.status(401).json({ message: "Invalid credentials" });
  const token = `admin.${admin.id}`;
  return res.json({
    token,
    admin: { id: admin.id, username: admin.username, name: admin.name }
  });
});

// ── Public endpoints ──
app.get("/api/public/banners", (_req, res) => {
  const db = readDb();
  res.json(db.banners);
});

app.get("/api/public/doctor-status", (_req, res) => {
  const db = readDb();
  res.json(db.doctorStatus);
});

app.get("/api/public/stores", (_req, res) => {
  const db = readDb();
  res.json(db.stores || []);
});

app.get("/api/public/health-services", (_req, res) => {
  const db = readDb();
  const services = (db.healthServices || []).filter((s) => s.active);
  res.json(services);
});

app.get("/api/public/categories", (_req, res) => {
  const db = readDb();
  const cats = [...new Set(db.medicines.map((m) => m.category))].sort();
  res.json(cats);
});

app.get("/api/public/medicines", (req, res) => {
  const { q = "", category = "", branch = "" } = req.query;
  const query = String(q).toLowerCase();
  const categoryQuery = String(category).toLowerCase();
  const branchQuery = String(branch).toLowerCase();
  const db = readDb();

  const filtered = db.medicines.filter((m) => {
    const nameMatch = m.name.toLowerCase().includes(query);
    const manufacturerMatch = m.manufacturer.toLowerCase().includes(query);
    const compositionMatch = (m.composition || "").toLowerCase().includes(query);
    const passesText = query ? nameMatch || manufacturerMatch || compositionMatch : true;
    const passesCategory = categoryQuery ? m.category.toLowerCase().includes(categoryQuery) : true;
    const passesBranch = branchQuery ? (m.branch || "").toLowerCase().includes(branchQuery) : true;
    return passesText && passesCategory && passesBranch;
  });

  res.json(filtered);
});

// ── Customer endpoints ──
app.post("/api/customer/prescriptions", requireCustomer, upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Prescription file is required" });
  const db = readDb();
  const prescription = {
    id: makeId("rx"),
    userId: req.userId,
    medicineName: req.body.medicineName || "General",
    notes: req.body.notes || "",
    imageUrl: `/uploads/${req.file.filename}`,
    status: "pending",
    uploadedAt: new Date().toISOString(),
    reviewedByAdminId: null
  };
  db.prescriptions.push(prescription);
  writeDb(db);
  res.status(201).json(prescription);
});

app.post("/api/customer/orders", requireCustomer, (req, res) => {
  const { items, paymentMethod, deliveryAddress } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "At least one item is required" });
  }

  const db = readDb();
  let totalPrice = 0;
  const orderItems = items.map((it) => {
    const medicine = db.medicines.find((m) => m.id === it.medicineId);
    if (!medicine) throw new Error(`Medicine not found: ${it.medicineId}`);
    const qty = Number(it.quantity || 1);
    totalPrice += medicine.discountPrice * qty;
    return {
      medicineId: medicine.id,
      medicineName: medicine.name,
      quantity: qty,
      unitPrice: medicine.discountPrice,
      requiresPrescription: medicine.requiresPrescription
    };
  });

  // For outside Cuddalore delivery, block prescription medicines
  if (req.body.deliveryArea === "Other") {
    const hasRxItem = orderItems.some((i) => i.requiresPrescription);
    if (hasRxItem) {
      return res.status(400).json({
        message: "Prescription medicines cannot be delivered outside Cuddalore"
      });
    }
  }

  const hasRxItem = orderItems.some((i) => i.requiresPrescription);
  const hasApprovedPrescription = db.prescriptions.some(
    (p) => p.userId === req.userId && p.status === "approved"
  );

  if (hasRxItem && !hasApprovedPrescription) {
    return res.status(400).json({
      message: "Prescription medicines require an approved prescription"
    });
  }

  const order = {
    id: makeId("order"),
    userId: req.userId,
    orderItems,
    totalPrice,
    paymentMethod: paymentMethod || "COD",
    paymentStatus: paymentMethod === "COD" ? "pending" : "paid",
    orderStatus: "confirmed",
    deliveryAddress: deliveryAddress || "Not provided",
    deliveryArea: req.body.deliveryArea || "Local",
    createdAt: new Date().toISOString()
  };

  db.orders.push(order);
  writeDb(db);
  res.status(201).json(order);
});

app.get("/api/customer/orders", requireCustomer, (req, res) => {
  const db = readDb();
  const myOrders = db.orders.filter((o) => o.userId === req.userId);
  res.json(myOrders);
});

// ── Admin: Medicines ──
app.get("/api/admin/medicines", requireAdmin, (_req, res) => {
  const db = readDb();
  res.json(db.medicines);
});

app.post("/api/admin/medicines", requireAdmin, (req, res) => {
  const payload = req.body;
  const required = ["name", "manufacturer", "category"];
  for (const key of required) {
    if (!payload[key]) return res.status(400).json({ message: `${key} is required` });
  }
  const db = readDb();
  const medicine = {
    id: makeId("med"),
    name: payload.name,
    manufacturer: payload.manufacturer,
    composition: payload.composition || "",
    category: payload.category,
    price: Number(payload.price || 0),
    discountPrice: Number(payload.discountPrice || payload.price || 0),
    requiresPrescription: Boolean(payload.requiresPrescription),
    stockQuantity: Number(payload.stockQuantity || 0),
    branch: payload.branch || "Thirupapuliyur",
    supplier: payload.supplier || "",
    storageLocation: payload.storageLocation || "",
    imageUrl: payload.imageUrl || ""
  };
  db.medicines.push(medicine);
  writeDb(db);
  res.status(201).json(medicine);
});

app.put("/api/admin/medicines/:id", requireAdmin, (req, res) => {
  const db = readDb();
  const med = db.medicines.find((m) => m.id === req.params.id);
  if (!med) return res.status(404).json({ message: "Medicine not found" });
  const fields = [
    "name", "manufacturer", "composition", "category", "price",
    "discountPrice", "requiresPrescription", "stockQuantity",
    "branch", "supplier", "storageLocation", "imageUrl"
  ];
  fields.forEach((field) => {
    if (req.body[field] !== undefined) med[field] = req.body[field];
  });
  writeDb(db);
  res.json(med);
});

app.delete("/api/admin/medicines/:id", requireAdmin, (req, res) => {
  const db = readDb();
  const index = db.medicines.findIndex((m) => m.id === req.params.id);
  if (index === -1) return res.status(404).json({ message: "Medicine not found" });
  const removed = db.medicines.splice(index, 1)[0];
  writeDb(db);
  res.json(removed);
});

// ── Admin: Stock Scan ──
app.post("/api/admin/stock/scan", requireAdmin, (req, res) => {
  const { ocrText = "" } = req.body;
  const clean = String(ocrText).trim();
  if (!clean) return res.status(400).json({ message: "ocrText is required" });
  const lines = clean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const medicineName = lines[0] || "Unknown Medicine";
  const manufacturerLine = lines.find((l) => /mfg|manufactured|manufacturer/i.test(l));
  const compositionLine = lines.find((l) => /composition|contains|ingredient/i.test(l));
  res.json({
    medicineName,
    manufacturer: manufacturerLine ? manufacturerLine.replace(/^[^:]*:\s*/i, "") : "Unknown",
    composition: compositionLine ? compositionLine.replace(/^[^:]*:\s*/i, "") : "Not detected"
  });
});

app.post("/api/admin/stock/update", requireAdmin, (req, res) => {
  const { medicineName, manufacturer, composition, category, price, discountPrice, stockQuantity, requiresPrescription, branch, supplier, storageLocation } = req.body;
  if (!medicineName) return res.status(400).json({ message: "medicineName is required" });
  const db = readDb();
  let medicine = db.medicines.find(
    (m) => m.name.toLowerCase() === String(medicineName).toLowerCase()
  );
  if (!medicine) {
    medicine = {
      id: makeId("med"),
      name: medicineName,
      manufacturer: manufacturer || "Unknown",
      composition: composition || "",
      category: category || "General",
      price: Number(price || 0),
      discountPrice: Number(discountPrice || price || 0),
      requiresPrescription: Boolean(requiresPrescription),
      stockQuantity: Number(stockQuantity || 0),
      branch: branch || "Thirupapuliyur",
      supplier: supplier || "",
      storageLocation: storageLocation || "",
      imageUrl: ""
    };
    db.medicines.push(medicine);
  } else {
    if (manufacturer) medicine.manufacturer = manufacturer;
    if (composition) medicine.composition = composition;
    if (category) medicine.category = category;
    if (price) medicine.price = Number(price);
    if (discountPrice) medicine.discountPrice = Number(discountPrice);
    if (requiresPrescription !== undefined) medicine.requiresPrescription = Boolean(requiresPrescription);
    // ADDITIVE: add the incoming quantity to existing stock
    if (stockQuantity) medicine.stockQuantity = (medicine.stockQuantity || 0) + Number(stockQuantity);
    if (branch) medicine.branch = branch;
    if (supplier) medicine.supplier = supplier;
    if (storageLocation) medicine.storageLocation = storageLocation;
  }
  db.inventoryLogs.push({
    id: makeId("inv"),
    medicineId: medicine.id,
    stockQuantity: medicine.stockQuantity,
    updatedByAdmin: req.adminId,
    timestamp: new Date().toISOString(),
    source: "manual"
  });
  writeDb(db);
  res.json(medicine);
});

// ── Admin: Prescriptions ──
app.get("/api/admin/prescriptions", requireAdmin, (_req, res) => {
  const db = readDb();
  res.json(db.prescriptions);
});

app.patch("/api/admin/prescriptions/:id", requireAdmin, (req, res) => {
  const { status } = req.body;
  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ message: "status must be approved or rejected" });
  }
  const db = readDb();
  const rx = db.prescriptions.find((p) => p.id === req.params.id);
  if (!rx) return res.status(404).json({ message: "Prescription not found" });
  rx.status = status;
  rx.reviewedByAdminId = req.adminId;
  rx.reviewedAt = new Date().toISOString();
  writeDb(db);
  res.json(rx);
});

// ── Admin: Orders ──
app.get("/api/admin/orders", requireAdmin, (_req, res) => {
  const db = readDb();
  res.json(db.orders);
});

app.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
  const { orderStatus } = req.body;
  const allowed = ["confirmed", "preparing", "out_for_delivery", "delivered"];
  if (!allowed.includes(orderStatus)) {
    return res.status(400).json({ message: "Invalid orderStatus" });
  }
  const db = readDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  order.orderStatus = orderStatus;
  writeDb(db);
  res.json(order);
});

// ── Admin: Doctor Status ──
app.get("/api/admin/doctor-status", requireAdmin, (_req, res) => {
  const db = readDb();
  res.json(db.doctorStatus);
});

app.put("/api/admin/doctor-status", requireAdmin, (req, res) => {
  const db = readDb();
  db.doctorStatus = {
    doctorName: req.body.doctorName || db.doctorStatus.doctorName || "In-house Doctor",
    active: Boolean(req.body.active),
    updatedAt: new Date().toISOString()
  };
  writeDb(db);
  res.json(db.doctorStatus);
});

// ── Admin: Banners ──
app.get("/api/admin/banners", requireAdmin, (_req, res) => {
  const db = readDb();
  res.json(db.banners);
});

app.post("/api/admin/banners", requireAdmin, (req, res) => {
  const { title, description, imageUrl, expiryDate } = req.body;
  if (!title) return res.status(400).json({ message: "title is required" });
  const db = readDb();
  const banner = {
    id: makeId("banner"),
    title,
    description: description || "",
    imageUrl: imageUrl || "",
    expiryDate: expiryDate || null
  };
  db.banners.push(banner);
  writeDb(db);
  res.status(201).json(banner);
});

app.delete("/api/admin/banners/:id", requireAdmin, (req, res) => {
  const db = readDb();
  const index = db.banners.findIndex((b) => b.id === req.params.id);
  if (index === -1) return res.status(404).json({ message: "Banner not found" });
  const removed = db.banners.splice(index, 1)[0];
  writeDb(db);
  res.json(removed);
});

// ── Admin: Health Services ──
app.get("/api/admin/health-services", requireAdmin, (_req, res) => {
  const db = readDb();
  res.json(db.healthServices || []);
});

app.put("/api/admin/health-services/:id", requireAdmin, (req, res) => {
  const db = readDb();
  if (!db.healthServices) db.healthServices = [];
  const svc = db.healthServices.find((s) => s.id === req.params.id);
  if (!svc) return res.status(404).json({ message: "Service not found" });
  const fields = ["title", "description", "price", "icon", "active", "availableAt", "expiryDate"];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) svc[f] = req.body[f];
  });
  writeDb(db);
  res.json(svc);
});

// ── Landing Page ── Redirects to separate portals
app.get("/", (_req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Raghavendra Medicals – Portal</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Inter', sans-serif; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%); color: white; }
    .container { text-align: center; max-width: 600px; padding: 40px; }
    .logo { font-size: 3rem; margin-bottom: 16px; }
    h1 { font-size: 2.2rem; font-weight: 800; margin-bottom: 8px; letter-spacing: -0.03em; }
    p { color: #94a3b8; margin-bottom: 48px; font-size: 1.05rem; }
    .cards { display: flex; gap: 24px; justify-content: center; flex-wrap: wrap; }
    .card { flex: 1; min-width: 220px; max-width: 260px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 20px; padding: 36px 24px; text-decoration: none; color: white; transition: all 0.3s ease; }
    .card:hover { transform: translateY(-6px); background: rgba(255,255,255,0.1); border-color: rgba(255,255,255,0.2);
      box-shadow: 0 20px 40px rgba(0,0,0,0.3); }
    .card-icon { font-size: 2.5rem; margin-bottom: 16px; }
    .card h2 { font-size: 1.1rem; font-weight: 700; margin-bottom: 8px; }
    .card span { font-size: 0.8rem; color: #94a3b8; }
    .api-badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(34,197,94,0.15); color: #4ade80;
      padding: 8px 16px; border-radius: 20px; font-size: 0.8rem; font-weight: 600; margin-top: 40px; }
    .dot { width: 8px; height: 8px; background: #4ade80; border-radius: 50%; animation: pulse 2s infinite; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">💊</div>
    <h1>Raghavendra Medicals</h1>
    <p>Choose your portal to get started</p>
    <div class="cards">
      <a href="http://localhost:4200" class="card">
        <div class="card-icon">🛍️</div>
        <h2>Customer Portal</h2>
        <span>Browse, order medicines & upload prescriptions</span>
      </a>
      <a href="http://localhost:4100" class="card">
        <div class="card-icon">⚙️</div>
        <h2>Admin Dashboard</h2>
        <span>Manage inventory, orders & pharmacy operations</span>
      </a>
    </div>
    <div class="api-badge"><div class="dot"></div> API Server Running</div>
  </div>
</body>
</html>`);
});

app.listen(PORT, () => {
  console.log(`Raghavendra Medicals API running at http://localhost:${PORT}`);
});
