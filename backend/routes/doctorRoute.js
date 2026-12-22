import express from "express";
import {
  doctorList,
  loginDoctor,
  demoLoginDoctor,
  getDoctorSession,
  logoutDoctor,
  appointmentsDoctor,
  appointmentComplete,
  appointmentCancel,
  doctorDashboard,
  doctorProfile,
  updateDoctorProfile,
} from "../controllers/doctorController.js";
import authDoctor from "../middleware/authDoctor.js";
import blockDemoMutations from "../middleware/blockDemoMutations.js";
import {
  createAuthLimiter,
  createDemoLoginLimiter,
} from "../middleware/rateLimiters.js";

const doctorRouter = express.Router();

// Public doctor endpoints
doctorRouter.get("/list", doctorList);
doctorRouter.post("/login", createAuthLimiter(), loginDoctor);
doctorRouter.post("/demo-login", createDemoLoginLimiter(), demoLoginDoctor);

// Enforce doctor authentication and strict read-only guard for demo sessions
// globally across all remaining /api/doctor/* routes.
doctorRouter.use(authDoctor, blockDemoMutations);

// Read-only endpoints (allowed for both real doctor and demo doctor)
doctorRouter.get("/session", getDoctorSession);
doctorRouter.get("/appointments", appointmentsDoctor);
doctorRouter.get("/dashboard", doctorDashboard);
doctorRouter.get("/profile", doctorProfile);

// Logout endpoint (allowed for demo doctor via blockDemoMutations allowlist)
doctorRouter.post("/logout", logoutDoctor);

// Mutating endpoints (blocked for demo doctor with 403 DEMO_READ_ONLY)
doctorRouter.post("/complete-appointment", appointmentComplete);
doctorRouter.post("/cancel-appointment", appointmentCancel);
doctorRouter.post("/update-profile", updateDoctorProfile);

export default doctorRouter;
