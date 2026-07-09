const { z } = require("zod");

const loginSchema = z.object({
  role: z.enum(["customer", "admin"]).default("customer"),
  phone: z.string().min(10).max(15).optional(),
  username: z.string().min(3).optional(),
  password: z.string().min(3).optional(),
  name: z.string().min(2).optional()
}).superRefine((payload, ctx) => {
  if (payload.role === "admin" && !payload.password) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["password"], message: "password is required for admin login" });
  }

  if (payload.role === "admin" && !payload.phone && !payload.username) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["phone"], message: "phone or username is required for admin login" });
  }

  if (payload.role === "customer" && !payload.phone) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["phone"], message: "phone is required for customer login" });
  }
});

const createOrderSchema = z.object({
  medicines: z.array(z.object({
    medicine_id: z.string().min(1),
    quantity: z.number().int().min(1),
    branch_id: z.string().min(1).optional()
  })).min(1),
  delivery_type: z.enum(["local", "outside"]),
  delivery_address: z.string().min(5),
  prescription_id: z.string().optional()
});

const approvePrescriptionSchema = z.object({
  prescription_id: z.string().min(1),
  status: z.enum(["approved", "rejected"])
});

const toggleDoctorSchema = z.object({
  status: z.enum(["active", "inactive"])
});

const addBannerSchema = z.object({
  title: z.string().min(2),
  image_url: z.string().url(),
  expiry: z.string().optional(),
  description: z.string().optional()
});

const updateOrderStatusSchema = z.object({
  status: z.enum(["pending", "approved", "out_for_delivery", "delivered"])
});

const requestOtpSchema = z.object({
  phone: z.string().min(10).max(15),
  name: z.string().min(2).optional()
});

const verifyOtpSchema = z.object({
  phone: z.string().min(10).max(15),
  otp: z.string().min(4),
  name: z.string().min(2).optional()
});

module.exports = {
  loginSchema,
  createOrderSchema,
  approvePrescriptionSchema,
  toggleDoctorSchema,
  addBannerSchema,
  updateOrderStatusSchema,
  requestOtpSchema,
  verifyOtpSchema
};
