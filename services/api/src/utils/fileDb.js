const fs = require("fs");
const path = require("path");
const { BRANCHES } = require("../config/constants");
const { getDemoSeed } = require("../config/demoSeed");

const DB_PATH = path.join(__dirname, "..", "..", "data", "db.json");

function ensureShape(db) {
  const base = getDemoSeed();
  const next = { ...base, ...db };
  next.users = Array.isArray(next.users) ? next.users : [];
  next.admins = Array.isArray(next.admins) ? next.admins : [];
  next.medicines = Array.isArray(next.medicines) ? next.medicines : [];
  next.inventory = Array.isArray(next.inventory) ? next.inventory : [];
  next.stores = Array.isArray(next.stores) && next.stores.length ? next.stores : BRANCHES;
  next.orders = Array.isArray(next.orders) ? next.orders : [];
  next.prescriptions = Array.isArray(next.prescriptions) ? next.prescriptions : [];
  next.banners = Array.isArray(next.banners) ? next.banners : [];
  next.inventoryLogs = Array.isArray(next.inventoryLogs) ? next.inventoryLogs : [];
  next.doctorStatus = next.doctorStatus || { status: "inactive", updatedAt: new Date().toISOString() };
  return next;
}

function readDb() {
  if (!fs.existsSync(DB_PATH)) {
    writeDb(getDemoSeed());
  }
  const raw = fs.readFileSync(DB_PATH, "utf8");
  return ensureShape(JSON.parse(raw));
}

function writeDb(db) {
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(ensureShape(db), null, 2));
  fs.renameSync(tempPath, DB_PATH);
}

function resetDbToSeed() {
  writeDb(getDemoSeed());
  return readDb();
}

module.exports = { readDb, writeDb, resetDbToSeed };
