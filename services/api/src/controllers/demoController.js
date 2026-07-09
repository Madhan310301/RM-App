const { asyncHandler } = require("../utils/asyncHandler");
const { readDb, resetDbToSeed } = require("../utils/fileDb");
const { SINGLE_BRANCH_ID } = require("../config/constants");

const resetDemo = asyncHandler(async (_req, res) => {
  const db = resetDbToSeed();

  res.success("Demo data reset completed", {
    admin_credentials: {
      phone: "9999999999",
      username: "admin",
      password: "admin123"
    },
    default_branch_id: SINGLE_BRANCH_ID,
    counts: {
      medicines: db.medicines.length,
      inventory: db.inventory.length,
      users: db.users.length,
      orders: db.orders.length,
      prescriptions: db.prescriptions.length
    }
  });
});

const getDemoSummary = asyncHandler(async (_req, res) => {
  const db = readDb();

  const pendingCount = db.prescriptions.filter((row) => row.status === "pending").length;
  const doctorStatus = db.doctorStatus?.status || "inactive";

  res.success("Demo summary fetched", {
    medicines_count: db.medicines.length,
    orders_count: db.orders.length,
    prescriptions_pending: pendingCount,
    doctor_status: doctorStatus
  });
});

module.exports = { resetDemo, getDemoSummary };
