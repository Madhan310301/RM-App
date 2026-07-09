const { asyncHandler } = require("../utils/asyncHandler");
const { readDb, writeDb } = require("../utils/fileDb");

function doctorAvailabilityMessage(status) {
  return status === "active" ? "Doctor Available Today" : "Doctor Not Available Today";
}

const getDoctorStatus = asyncHandler(async (_req, res) => {
  const db = readDb();
  const d = db.doctorStatus || {};
  res.success("Doctor status fetched", {
    doctorName: d.doctorName || "Dr.V.S.Venkatesh Kumar,M.B.B.S,M.D",
    specialty: d.specialty || "",
    timings: d.timings || "",
    active: d.active === true || d.status === "active",
    status: d.status || (d.active ? "active" : "inactive"),
    updatedAt: d.updatedAt || new Date().toISOString()
  });
});

const updateDoctor = asyncHandler(async (req, res) => {
  const db = readDb();
  const active = req.body.active === true || req.body.active === "true";
  db.doctorStatus = {
    doctorName: req.body.doctorName || (db.doctorStatus && db.doctorStatus.doctorName) || "Dr.V.S.Venkatesh Kumar,M.B.B.S,M.D",
    specialty: req.body.specialty || (db.doctorStatus && db.doctorStatus.specialty) || "",
    timings: req.body.timings || (db.doctorStatus && db.doctorStatus.timings) || "",
    active,
    status: active ? "active" : "inactive",
    updatedAt: new Date().toISOString(),
    updatedBy: req.user?.sub || "admin"
  };
  writeDb(db);
  res.success("Doctor status updated", db.doctorStatus);
});

module.exports = { getDoctorStatus, updateDoctor };
