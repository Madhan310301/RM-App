const { readDb } = require("../utils/fileDb");
const { asyncHandler } = require("../utils/asyncHandler");

const listMedicines = asyncHandler(async (req, res) => {
  const db = readDb();
  const q = String(req.query.q || "").trim().toLowerCase().replace(/\s+/g, " ");

  const list = db.medicines.filter((m) => {
    if (!q) return true;
    return [m.name, m.composition, m.manufacturer, m.supplier, m.category]
      .some((x) => String(x || "").toLowerCase().includes(q));
  });

  res.success("Medicines fetched", list);
});

const getMedicineById = asyncHandler(async (req, res) => {
  const db = readDb();
  const med = db.medicines.find((m) => m.id === req.params.id);
  if (!med) return res.fail(404, "Medicine not found", {});
  res.success("Medicine fetched", med);
});

module.exports = { listMedicines, getMedicineById };
