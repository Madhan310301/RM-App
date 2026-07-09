const { asyncHandler } = require("../utils/asyncHandler");
const { parseInventoryUpload, getInventoryTable, upsertMedicineAndInventory } = require("../services/inventoryService");
const { SINGLE_BRANCH_ID } = require("../config/constants");

const uploadBill = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.fail(400, "Bill file is required", {});
  }

  const parsed = await parseInventoryUpload(req.file);
  res.success("Bill parsed", {
    requires_confirmation: true,
    extracted_count: parsed.rows.length,
    extracted_rows: parsed.rows,
    preview_text: String(parsed.rawText || "").slice(0, 1000)
  });
});

const uploadFile = asyncHandler(async (req, res) => {
  const confirm = String(req.body.confirm || "false") === "true";
  let items = [];

  if (req.file) {
    const parsed = await parseInventoryUpload(req.file);
    items = parsed.rows;
  } else if (Array.isArray(req.body.items)) {
    items = req.body.items;
  } else if (typeof req.body.items === "string") {
    try {
      items = JSON.parse(req.body.items);
    } catch (_error) {
      return res.fail(400, "items must be valid JSON array", {});
    }
  }

  if (!Array.isArray(items) || !items.length) {
    return res.fail(400, "No inventory rows found", {});
  }

  if (!confirm) {
    return res.success("Upload parsed", {
      requires_confirmation: true,
      items
    });
  }

  const branchId = req.body.branch_id || SINGLE_BRANCH_ID;
  const merged = items.map((item) => ({ ...item, branch_id: item.branch_id || branchId, source: "upload-file" }));
  const saved = upsertMedicineAndInventory(merged, req.user.sub);

  res.success("Inventory updated", {
    updated_count: saved.length,
    rows: saved
  });
});

const getInventory = asyncHandler(async (req, res) => {
  const rows = getInventoryTable(req.query.branch_id || SINGLE_BRANCH_ID);
  res.success("Inventory fetched", { inventory: rows, branch_id: SINGLE_BRANCH_ID });
});

const updateStock = asyncHandler(async (req, res) => {
  const { medicineName, manufacturer, composition, category, price, discountPrice, stockQuantity, branch } = req.body;
  const db = readDb();
  
  // Find or create medicine
  let med = db.medicines.find(m => m.name.toLowerCase() === medicineName.toLowerCase() && m.branch === branch);
  
  if (med) {
    med.stockQuantity = Number(stockQuantity);
    med.price = Number(price);
    med.discountPrice = Number(discountPrice);
    if (category) med.category = category;
  } else {
    med = {
      id: "med-" + Date.now(),
      name: medicineName,
      manufacturer: manufacturer || "Unknown",
      composition: composition || "",
      category: category || "General",
      price: Number(price),
      discountPrice: Number(discountPrice),
      stockQuantity: Number(stockQuantity),
      branch: branch || "Thirupapuliyur",
      requiresPrescription: false
    };
    db.medicines.push(med);
  }
  
  writeDb(db);
  res.success("Stock updated", med);
});

module.exports = { uploadBill, uploadFile, getInventory, updateStock };
