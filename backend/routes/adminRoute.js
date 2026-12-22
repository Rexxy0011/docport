import express from "express";
import {
  addDoctor,
  allDoctors,
  loginAdmin,
  demoLoginAdmin,
  getAdminSession,
  logoutAdmin,
  AppointmentsAdmin,
  appointmentCancel,
  adminDashboard,
} from "../controllers/adminController.js";
import upload from "../middleware/multer.js";
import authAdmin from "../middleware/authAdmin.js";
import blockDemoMutations from "../middleware/blockDemoMutations.js";
import { changeAvailability } from "../controllers/doctorController.js";
import {
  createAuthLimiter,
  createDemoLoginLimiter,
} from "../middleware/rateLimiters.js";

const adminRouter = express.Router();

// Public admin auth endpoints
adminRouter.post("/login", createAuthLimiter(), loginAdmin);
adminRouter.post("/demo-login", createDemoLoginLimiter(), demoLoginAdmin);

// Enforce admin authentication and strict read-only guard for demo sessions
// globally across all remaining /api/admin/* routes.
adminRouter.use(authAdmin, blockDemoMutations);

// Read-only endpoints (allowed for both real admin and demo admin)
adminRouter.get("/session", getAdminSession);
adminRouter.get("/dashboard", adminDashboard);
adminRouter.get("/all-doctors", allDoctors);
adminRouter.get("/appointments", AppointmentsAdmin);

// Logout endpoint (allowed for demo admin via blockDemoMutations allowlist)
adminRouter.post("/logout", logoutAdmin);

// Legacy POST read endpoints preserved for real-admin backward compatibility
// (blocked for demo admin by blockDemoMutations; SPA uses GET above)
adminRouter.post("/all-doctors", allDoctors);
adminRouter.post("/appointments", AppointmentsAdmin);

// Mutating endpoints (blocked for demo admin before multer/Cloudinary/DB)
adminRouter.post("/add-doctor", upload.single("image"), addDoctor);
adminRouter.post("/change-availability", changeAvailability);
adminRouter.post("/cancel-appointment", appointmentCancel);

export default adminRouter;
