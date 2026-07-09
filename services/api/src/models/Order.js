const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    medicines: [
      {
        medicine_id: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
        quantity: { type: Number, required: true },
        branch_id: { type: mongoose.Schema.Types.ObjectId, ref: "Store", required: true }
      }
    ],
    total_price: { type: Number, default: 0 },
    status: { type: String, default: "pending" },
    delivery_type: { type: String, enum: ["local", "outside"], required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.models.Order || mongoose.model("Order", orderSchema);
