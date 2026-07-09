const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { readDb, writeDb } = require("../utils/fileDb");
const { makeId } = require("../utils/id");
const { JWT_SECRET, JWT_EXPIRES_IN } = require("../config/constants");

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      name: user.name,
      phone: user.phone || null
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

async function login(payload) {
  const db = readDb();

  if (payload.role === "admin") {
    let admin = db.users.find((u) => u.role === "admin" && (u.phone === payload.phone || u.username === payload.username));
    if (!admin) {
      const legacy = db.admins.find((a) => a.username === payload.username);
      if (legacy) {
        admin = {
          id: legacy.id,
          role: "admin",
          name: legacy.name,
          username: legacy.username,
          phone: legacy.phone || null,
          passwordHash: legacy.passwordHash || null,
          password: legacy.password || null
        };
      }
    }

    if (!admin) {
      throw Object.assign(new Error("Admin not found"), { status: 401 });
    }

    const pass = payload.password || "";
    let ok = false;

    if (admin.passwordHash) {
      ok = await bcrypt.compare(pass, admin.passwordHash);
    } else if (admin.password) {
      ok = pass === admin.password;
    }

    if (!ok) {
      throw Object.assign(new Error("Invalid credentials"), { status: 401 });
    }

    const token = signToken(admin);
    return {
      token,
      user: {
        id: admin.id,
        role: "admin",
        name: admin.name,
        username: admin.username || null,
        phone: admin.phone || null
      }
    };
  }

  const phone = payload.phone;
  if (!phone) {
    throw Object.assign(new Error("phone is required for customer login"), { status: 400 });
  }

  let customer = db.users.find((u) => u.role === "customer" && u.phone === phone);
  if (!customer) {
    customer = {
      id: makeId("user"),
      role: "customer",
      name: payload.name || "Customer",
      phone,
      createdAt: new Date().toISOString()
    };
    db.users.push(customer);
    writeDb(db);
  } else if (payload.name && payload.name.trim() !== "" && payload.name !== "Customer" && customer.name !== payload.name) {
    customer.name = payload.name.trim();
    writeDb(db);
  }

  const token = signToken(customer);
  return {
    token,
    user: {
      id: customer.id,
      role: customer.role,
      name: customer.name,
      phone: customer.phone
    }
  };
}

async function requestCustomerOtp(payload) {
  const phone = String(payload.phone || "").trim();
  if (!phone) {
    throw Object.assign(new Error("phone is required"), { status: 400 });
  }

  const db = readDb();
  let customer = db.users.find((u) => u.role === "customer" && u.phone === phone);
  if (!customer) {
    customer = {
      id: makeId("user"),
      role: "customer",
      name: payload.name || "Customer",
      phone,
      createdAt: new Date().toISOString()
    };
    db.users.push(customer);
  } else if (payload.name && payload.name.trim() !== "" && payload.name !== "Customer" && customer.name !== payload.name) {
    customer.name = payload.name.trim();
  }

  // Demo mode: static OTP for predictable presentation flow.
  db.otpRequests = Array.isArray(db.otpRequests) ? db.otpRequests : [];
  db.otpRequests.push({
    id: makeId("otp"),
    phone,
    otp: "123456",
    createdAt: new Date().toISOString()
  });
  writeDb(db);

  return {
    phone,
    otp_sent: true,
    demo_otp: "123456"
  };
}

async function verifyCustomerOtp(payload) {
  const phone = String(payload.phone || "").trim();
  const otp = String(payload.otp || "").trim();

  if (!phone || !otp) {
    throw Object.assign(new Error("phone and otp are required"), { status: 400 });
  }

  if (otp !== "123456") {
    throw Object.assign(new Error("Invalid OTP"), { status: 401 });
  }

  return login({
    role: "customer",
    phone,
    name: payload.name || "Customer"
  });
}

module.exports = { login, requestCustomerOtp, verifyCustomerOtp };
