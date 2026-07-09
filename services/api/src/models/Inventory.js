const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema(
  {
    medicine_id: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: "Store", required: true },
    quantity: { type: Number, default: 0 },
    storage_location: { type: String, default: "Rack" }
  },
  { timestamps: true }
);

module.exports = mongoose.models.Inventory || mongoose.model("Inventory", inventorySchema);
