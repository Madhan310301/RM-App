const mongoose = require("mongoose");

const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, index: true },
    composition: { type: String, default: "" },
    manufacturer: { type: String, default: "" },
    supplier: { type: String, default: "" },
    stock_price: { type: Number, default: 0 },
    retail_price: { type: Number, default: 0 },
    requires_prescription: { type: Boolean, default: false },
    is_schedule_h: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.models.Medicine || mongoose.model("Medicine", medicineSchema);
