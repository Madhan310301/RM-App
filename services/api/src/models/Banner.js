const mongoose = require("mongoose");

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    image_url: { type: String, required: true },
    expiry: { type: Date, default: null },
    description: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.models.Banner || mongoose.model("Banner", bannerSchema);
