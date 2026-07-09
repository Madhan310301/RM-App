const BRANCHES = [
  {
    id: "store-jai-sri-raghavendra-cuddalore",
    name: "Jai Sri Raghavendra Medicals (Cuddalore)",
    address: "Cuddalore",
    pincode: "607002"
  }
];

module.exports = {
  BRANCHES,
  SINGLE_BRANCH_ID: BRANCHES[0].id,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  JWT_SECRET: process.env.JWT_SECRET || "dev-secret-change-in-production"
};
