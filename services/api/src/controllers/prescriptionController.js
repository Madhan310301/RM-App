const { asyncHandler } = require("../utils/asyncHandler");
const { readDb, writeDb } = require("../utils/fileDb");
const { makeId } = require("../utils/id");

const uploadPrescription = asyncHandler(async (req, res) => {
  if (!req.file) return res.fail(400, "Prescription file is required", {});

  const db = readDb();
  const prescription = {
    id: makeId("rx"),
    user_id: req.user.sub,
    file_url: `/uploads/${req.file.filename}`,
    image_url: `/uploads/${req.file.filename}`,
    status: "pending",
    verified_by: null,
    created_at: new Date().toISOString()
  };

  db.prescriptions.push(prescription);
  writeDb(db);
  res.status(201).success("Prescription uploaded", { prescription });
});

const listPrescriptions = asyncHandler(async (_req, res) => {
  const db = readDb();
  // Return array directly, and align field names with admin-web expectations
  const list = (db.prescriptions || []).map(p => ({
    id: p.id,
    userId: p.user_id,
    medicineName: p.medicine_name || "Prescription Request",
    imageUrl: p.image_url,
    status: p.status,
    notes: p.notes || "",
    uploadedAt: p.created_at || new Date().toISOString()
  }));
  res.success("Prescriptions fetched", list);
});

const approvePrescription = asyncHandler(async (req, res) => {
  const db = readDb();
  const row = db.prescriptions.find((p) => p.id === req.params.id);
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
  if (row.status === "approved") {
    console.log(`[PRESCRIPTION] approved id=${row.id} by=${req.user.sub}`);
  }
  res.success("Prescription status updated", { prescription: row });
});

module.exports = {
  uploadPrescription,
  listPrescriptions,
  approvePrescription
};
