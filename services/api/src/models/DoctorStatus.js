const mongoose = require("mongoose");

const doctorStatusSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["active", "inactive"], default: "inactive" }
  },
  { timestamps: true }
);

module.exports = mongoose.models.DoctorStatus || mongoose.model("DoctorStatus", doctorStatusSchema);
