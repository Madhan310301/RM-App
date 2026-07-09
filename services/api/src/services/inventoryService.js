const fs = require("fs");
const { readDb, writeDb } = require("../utils/fileDb");
const { makeId } = require("../utils/id");
const { parseBillByFile } = require("./ocrService");
const { SINGLE_BRANCH_ID } = require("../config/constants");

function getInventoryTable(branchId) {
  const db = readDb();
  const stores = db.stores;
  const selectedBranch = branchId || SINGLE_BRANCH_ID;

  const rows = db.inventory
    .filter((inv) => inv.branch_id === selectedBranch)
    .map((inv) => {
      const med = db.medicines.find((m) => m.id === inv.medicine_id) || {};
      const store = stores.find((s) => s.id === inv.branch_id) || {};

      return {
        medicine_id: med.id || inv.medicine_id,
        name: med.name || "Unknown",
        composition: med.composition || "",
        manufacturer: med.manufacturer || "",
        supplier: med.supplier || "",
        storage: inv.storage_location || "",
        stock_price: med.stock_price || 0,
        retail_price: med.retail_price || 0,
        quantity: inv.quantity || 0,
        branch: store.name || inv.branch_id,
        branch_id: inv.branch_id
      };
    });

  rows.sort((a, b) => a.name.localeCompare(b.name));

  return rows.map((row, index) => ({
    ...row,
    s_no: index + 1
  }));
}

function upsertMedicineAndInventory(items, adminId) {
  const db = readDb();
  const results = [];

  for (const item of items) {
    const name = String(item.name || item.medicine_name || "").trim();
    const branchId = item.branch_id || SINGLE_BRANCH_ID;
    const qty = Number(item.quantity || 0);

    if (!name || !branchId) {
      continue;
    }

    let medicine = db.medicines.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (!medicine) {
      medicine = {
        id: makeId("med"),
        name,
        composition: item.composition || "",
        manufacturer: item.manufacturer || "Unknown",
        supplier: item.supplier || "",
        stock_price: Number(item.stock_price || 0),
        retail_price: Number(item.retail_price || 0),
        requires_prescription: Boolean(item.requires_prescription),
        is_schedule_h: Boolean(item.is_schedule_h)
      };
      db.medicines.push(medicine);
    } else {
      medicine.composition = item.composition || medicine.composition;
      medicine.manufacturer = item.manufacturer || medicine.manufacturer;
      medicine.supplier = item.supplier || medicine.supplier;
      medicine.stock_price = Number(item.stock_price || medicine.stock_price || 0);
      medicine.retail_price = Number(item.retail_price || medicine.retail_price || 0);
      if (item.requires_prescription !== undefined) medicine.requires_prescription = Boolean(item.requires_prescription);
      if (item.is_schedule_h !== undefined) medicine.is_schedule_h = Boolean(item.is_schedule_h);
    }

    let inv = db.inventory.find((x) => x.medicine_id === medicine.id && x.branch_id === branchId);
    if (!inv) {
      inv = {
        id: makeId("inv"),
        medicine_id: medicine.id,
        branch_id: branchId,
        quantity: 0,
        storage_location: item.storage_location || "Rack"
      };
      db.inventory.push(inv);
    }

    inv.quantity = Number(inv.quantity || 0) + qty;
    inv.storage_location = item.storage_location || inv.storage_location;
    inv.updated_at = new Date().toISOString();

    db.inventoryLogs.push({
      id: makeId("log"),
      medicine_id: medicine.id,
      branch_id: branchId,
      quantity_added: qty,
      updated_by: adminId,
      source: item.source || "file-upload",
      timestamp: new Date().toISOString()
    });

    results.push({
      medicine_id: medicine.id,
      medicine_name: medicine.name,
      branch_id: branchId,
      quantity: inv.quantity
    });
  }

  writeDb(db);
  return results;
}

async function parseInventoryUpload(file) {
  const parsed = await parseBillByFile(file.path, file.originalname, file.mimetype || "");
  try {
    fs.unlinkSync(file.path);
  } catch (_error) {
    // ignore file cleanup errors in demo mode
  }
  return parsed;
}

module.exports = {
  getInventoryTable,
  upsertMedicineAndInventory,
  parseInventoryUpload
};
