const { asyncHandler } = require("../utils/asyncHandler");
const { readDb, writeDb } = require("../utils/fileDb");
const { makeId } = require("../utils/id");

const listBanners = asyncHandler(async (_req, res) => {
  const db = readDb();
  const now = Date.now();
  const rows = db.banners.filter((b) => !b.expiry || new Date(b.expiry).getTime() >= now);
  res.success("Banners fetched", rows);
});

const addBanner = asyncHandler(async (req, res) => {
  const db = readDb();
  const banner = {
    id: makeId("banner"),
    title: req.body.title,
    image_url: req.body.image_url,
    description: req.body.description || "",
    expiry: req.body.expiry || null,
    created_at: new Date().toISOString()
  };

  db.banners.push(banner);
  writeDb(db);
  res.status(201).success("Banner created", { banner });
});

const deleteBanner = asyncHandler(async (req, res) => {
  const db = readDb();
  db.banners = db.banners.filter((b) => b.id !== req.params.id);
  writeDb(db);
  res.success("Banner deleted", {});
});

module.exports = { listBanners, addBanner, deleteBanner };
