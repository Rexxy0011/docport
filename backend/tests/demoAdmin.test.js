import { describe, it, expect, beforeEach, vi } from "vitest";
import express from "express";
import bcrypt from "bcrypt";
import request from "supertest";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "test-secret";
process.env.ADMIN_EMAIL = "real-admin@docport.com";
process.env.ADMIN_PASSWORD = "super-secret-password";
process.env.PAYSTACK_SECRET_KEY = "sk_test_xyz";

const uploadMock = vi.fn().mockResolvedValue({ secure_url: "https://cdn/img.png" });

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    uploader: { upload: uploadMock },
  },
}));

const { default: adminRouter } = await import("../routes/adminRoute.js");
const { default: userRouter } = await import("../routes/userRoute.js");
const { default: doctorRouter } = await import("../routes/doctorRoute.js");
const { default: adminModel } = await import("../models/adminModel.js");
const { default: doctorModel } = await import("../models/doctorModel.js");
const { default: userModel } = await import("../models/userModel.js");
const { default: appointmentModel } = await import(
  "../models/appointmentModel.js"
);

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRouter);
  app.use("/api/user", userRouter);
  app.use("/api/doctor", doctorRouter);
  return app;
};

describe("Demo Admin (Read-Only) mode", () => {
  let app;

  beforeEach(() => {
    app = buildApp();
    uploadMock.mockClear();
    process.env.ENABLE_DEMO_ADMIN = "true";
  });

  it("returns 403 on POST /api/admin/demo-login when ENABLE_DEMO_ADMIN is not true", async () => {
    process.env.ENABLE_DEMO_ADMIN = "false";

    const res = await request(app).post("/api/admin/demo-login");

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.token).toBeUndefined();
  });

  it("lazily creates a sandboxed demo admin, seeds an empty DB, and allows all read-only GET endpoints", async () => {
    const loginRes = await request(app).post("/api/admin/demo-login");

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.token).toBeTruthy();
    expect(loginRes.body.admin.isDemo).toBe(true);
    expect(loginRes.body.admin.email).toBe("demo-admin@docport.com");
    expect(JSON.stringify(loginRes.body)).not.toContain(
      process.env.ADMIN_PASSWORD
    );
    expect(JSON.stringify(loginRes.body)).not.toContain(
      process.env.ADMIN_EMAIL
    );

    const decoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET);
    expect(decoded.role).toBe("admin");
    expect(decoded.isDemo).toBe(true);
    // Token TTL should be short-lived (~2 hours).
    expect(decoded.exp - decoded.iat).toBe(2 * 60 * 60);

    const dbDemoAdmin = await adminModel.findOne({
      email: "demo-admin@docport.com",
    });
    expect(dbDemoAdmin).toBeTruthy();
    expect(dbDemoAdmin.isDemo).toBe(true);

    const authHeader = `Bearer ${loginRes.body.token}`;

    const [sessionRes, dashRes, docsRes, apptsRes, logoutRes] =
      await Promise.all([
        request(app)
          .get("/api/admin/session")
          .set("Authorization", authHeader),
        request(app)
          .get("/api/admin/dashboard")
          .set("Authorization", authHeader),
        request(app)
          .get("/api/admin/all-doctors")
          .set("Authorization", authHeader),
        request(app)
          .get("/api/admin/appointments")
          .set("Authorization", authHeader),
        request(app)
          .post("/api/admin/logout")
          .set("Authorization", authHeader),
      ]);

    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.admin.isDemo).toBe(true);

    expect(dashRes.status).toBe(200);
    expect(dashRes.body.dashData.doctors).toBeGreaterThan(0);
    expect(dashRes.body.dashData.appointment).toBeGreaterThan(0);
    expect(dashRes.body.dashData.patients).toBeGreaterThan(0);

    expect(docsRes.status).toBe(200);
    expect(docsRes.body.doctors.length).toBeGreaterThan(0);

    expect(apptsRes.status).toBe(200);
    expect(apptsRes.body.appointments.length).toBeGreaterThan(0);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });

  it("does not overwrite or seed when real database records already exist", async () => {
    await doctorModel.create({
      name: "Dr. Real Existing",
      email: "real.doc@clinic.com",
      password: await bcrypt.hash("password123", 10),
      image: "img",
      speciality: "Neurologist",
      degree: "MD",
      experience: "10 Years",
      about: "Existing real doctor",
      fees: 25000,
      address: { line1: "1 Clinic Rd", line2: "Lagos" },
      date: Date.now(),
    });

    const loginRes = await request(app).post("/api/admin/demo-login");
    expect(loginRes.status).toBe(200);

    const docs = await doctorModel.find({});
    expect(docs).toHaveLength(1);
    expect(docs[0].email).toBe("real.doc@clinic.com");
  });

  it("blocks all mutating admin requests (POST/PUT/PATCH/DELETE) and shared auth/payment/upload routes with 403 DEMO_READ_ONLY", async () => {
    const loginRes = await request(app).post("/api/admin/demo-login");
    const authHeader = `Bearer ${loginRes.body.token}`;

    const [doc] = await doctorModel.find({}).limit(1);
    const [appt] = await appointmentModel.find({ cancelled: false }).limit(1);
    const [user] = await userModel.find({}).limit(1);

    const initialAvailable = doc.available;

    // 1. Add doctor (multipart + Cloudinary upload must NOT run)
    const addDocRes = await request(app)
      .post("/api/admin/add-doctor")
      .set("Authorization", authHeader)
      .field("name", "Blocked Doc")
      .field("email", "blocked@docport.com")
      .field("password", "password123")
      .field("speciality", "Dermatologist")
      .field("degree", "MBBS")
      .field("experience", "2 Years")
      .field("about", "Should be blocked")
      .field("fees", "10000")
      .field("address", JSON.stringify({ line1: "1", line2: "2" }));

    expect(addDocRes.status).toBe(403);
    expect(addDocRes.body).toEqual({
      success: false,
      code: "DEMO_READ_ONLY",
      message: "Demo Admin mode is read-only. Changes are disabled.",
    });
    expect(uploadMock).not.toHaveBeenCalled();

    // 2. Toggle doctor availability
    const availRes = await request(app)
      .post("/api/admin/change-availability")
      .set("Authorization", authHeader)
      .send({ docId: String(doc._id) });

    expect(availRes.status).toBe(403);
    expect(availRes.body.code).toBe("DEMO_READ_ONLY");
    expect((await doctorModel.findById(doc._id)).available).toBe(
      initialAvailable
    );

    // 3. Cancel appointment
    const cancelRes = await request(app)
      .post("/api/admin/cancel-appointment")
      .set("Authorization", authHeader)
      .send({ appointmentId: String(appt._id) });

    expect(cancelRes.status).toBe(403);
    expect(cancelRes.body.code).toBe("DEMO_READ_ONLY");
    expect((await appointmentModel.findById(appt._id)).cancelled).toBe(false);

    // 4. PUT / PATCH / DELETE against admin routes
    const [putRes, patchRes, delRes] = await Promise.all([
      request(app)
        .put("/api/admin/doctors/123")
        .set("Authorization", authHeader)
        .send({ name: "Hacked" }),
      request(app)
        .patch("/api/admin/doctors/123")
        .set("Authorization", authHeader)
        .send({ available: false }),
      request(app)
        .delete("/api/admin/appointments/123")
        .set("Authorization", authHeader),
    ]);

    expect(putRes.status).toBe(403);
    expect(putRes.body.code).toBe("DEMO_READ_ONLY");
    expect(patchRes.status).toBe(403);
    expect(patchRes.body.code).toBe("DEMO_READ_ONLY");
    expect(delRes.status).toBe(403);
    expect(delRes.body.code).toBe("DEMO_READ_ONLY");

    // 5. Shared password reset, payment, and upload endpoints with demo admin token
    const [forgotRes, resetRes, payRes, profileRes] = await Promise.all([
      request(app)
        .post("/api/user/forgot-password")
        .set("Authorization", authHeader)
        .send({ email: user.email }),
      request(app)
        .post("/api/user/reset-password")
        .set("Authorization", authHeader)
        .send({ email: user.email, otp: "123456", newPassword: "newpassword" }),
      request(app)
        .post("/api/user/initiate-payment")
        .set("Authorization", authHeader)
        .send({ appointmentId: String(appt._id) }),
      request(app)
        .post("/api/user/update-profile")
        .set("Authorization", authHeader)
        .field("name", "Mutated"),
    ]);

    for (const r of [forgotRes, resetRes, payRes, profileRes]) {
      expect(r.status).toBe(403);
      expect(r.body.code).toBe("DEMO_READ_ONLY");
    }
  });

  it("revokes active demo tokens if ENABLE_DEMO_ADMIN is turned off", async () => {
    const loginRes = await request(app).post("/api/admin/demo-login");
    process.env.ENABLE_DEMO_ADMIN = "false";

    const dashRes = await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${loginRes.body.token}`);

    expect(dashRes.status).toBe(401);
    expect(dashRes.body.success).toBe(false);
  });

  it("keeps real super-admin login and mutations working identically", async () => {
    const doc = await doctorModel.create({
      name: "Dr. Real Admin Target",
      email: "target.doc@clinic.com",
      password: await bcrypt.hash("password123", 10),
      image: "img",
      speciality: "General Physician",
      degree: "MBBS",
      experience: "4 Years",
      about: "Test",
      available: true,
      fees: 12000,
      address: { line1: "1", line2: "2" },
      date: Date.now(),
    });

    const loginRes = await request(app).post("/api/admin/login").send({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.admin.isDemo).toBe(false);

    const authHeader = `Bearer ${loginRes.body.token}`;

    const [sessionRes, docsRes, availRes] = await Promise.all([
      request(app).get("/api/admin/session").set("Authorization", authHeader),
      request(app)
        .get("/api/admin/all-doctors")
        .set("Authorization", authHeader),
      request(app)
        .post("/api/admin/change-availability")
        .set("Authorization", authHeader)
        .send({ docId: String(doc._id) }),
    ]);

    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.admin.isDemo).toBe(false);
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.doctors).toHaveLength(1);
    expect(availRes.status).toBe(200);
    expect(availRes.body.success).toBe(true);
    expect((await doctorModel.findById(doc._id)).available).toBe(false);
  });
});

describe("Demo Doctor (Read-Only) mode", () => {
  let app;

  beforeEach(() => {
    app = buildApp();
    process.env.ENABLE_DEMO_ADMIN = "true";
    delete process.env.ENABLE_DEMO_DOCTOR;
  });

  it("returns 403 on POST /api/doctor/demo-login when demo mode is disabled", async () => {
    process.env.ENABLE_DEMO_ADMIN = "false";

    const res = await request(app).post("/api/doctor/demo-login");

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.token).toBeUndefined();
  });

  it("issues a 2h read-only doctor JWT, allows all GET doctor endpoints, and blocks all mutations with 403 DEMO_READ_ONLY", async () => {
    const loginRes = await request(app).post("/api/doctor/demo-login");

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.token).toBeTruthy();
    expect(loginRes.body.doctor.isDemo).toBe(true);
    expect(loginRes.body.doctor.role).toBe("doctor");

    const decoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET);
    expect(decoded.role).toBe("doctor");
    expect(decoded.isDemo).toBe(true);
    expect(decoded.exp - decoded.iat).toBe(2 * 60 * 60);

    const authHeader = `Bearer ${loginRes.body.token}`;

    // Read-only endpoints + logout succeed
    const [sessionRes, dashRes, apptsRes, profileRes, logoutRes] =
      await Promise.all([
        request(app)
          .get("/api/doctor/session")
          .set("Authorization", authHeader),
        request(app)
          .get("/api/doctor/dashboard")
          .set("Authorization", authHeader),
        request(app)
          .get("/api/doctor/appointments")
          .set("Authorization", authHeader),
        request(app)
          .get("/api/doctor/profile")
          .set("Authorization", authHeader),
        request(app)
          .post("/api/doctor/logout")
          .set("Authorization", authHeader),
      ]);

    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.doctor.isDemo).toBe(true);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.dashData.appointments).toBeGreaterThan(0);
    expect(apptsRes.status).toBe(200);
    expect(apptsRes.body.appointments.length).toBeGreaterThan(0);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.profileData._id).toBe(loginRes.body.doctor.id);
    expect(logoutRes.status).toBe(200);

    const targetAppt = apptsRes.body.appointments.find(
      (a) => !a.cancelled && !a.isCompleted
    );
    const originalFees = profileRes.body.profileData.fees;

    // All mutating doctor requests blocked with 403 DEMO_READ_ONLY
    const [completeRes, cancelRes, updateRes, putRes, delRes] =
      await Promise.all([
        request(app)
          .post("/api/doctor/complete-appointment")
          .set("Authorization", authHeader)
          .send({ appointmentId: String(targetAppt._id) }),
        request(app)
          .post("/api/doctor/cancel-appointment")
          .set("Authorization", authHeader)
          .send({ appointmentId: String(targetAppt._id) }),
        request(app)
          .post("/api/doctor/update-profile")
          .set("Authorization", authHeader)
          .send({ fees: 999999, address: { line1: "X", line2: "Y" }, available: false }),
        request(app)
          .put("/api/doctor/profile")
          .set("Authorization", authHeader)
          .send({ fees: 1 }),
        request(app)
          .delete("/api/doctor/appointments/123")
          .set("Authorization", authHeader),
      ]);

    for (const r of [completeRes, cancelRes, updateRes, putRes, delRes]) {
      expect(r.status).toBe(403);
      expect(r.body).toEqual({
        success: false,
        code: "DEMO_READ_ONLY",
        message: "Demo Doctor mode is read-only. Changes are disabled.",
      });
    }

    // Confirm DB records were not mutated
    const refreshedAppt = await appointmentModel.findById(targetAppt._id);
    expect(refreshedAppt.isCompleted).toBe(false);
    expect(refreshedAppt.cancelled).toBe(false);
    const refreshedDoc = await doctorModel.findById(loginRes.body.doctor.id);
    expect(refreshedDoc.fees).toBe(originalFees);
  });

  it("revokes active demo doctor tokens when demo mode is disabled", async () => {
    const loginRes = await request(app).post("/api/doctor/demo-login");
    process.env.ENABLE_DEMO_ADMIN = "false";

    const res = await request(app)
      .get("/api/doctor/dashboard")
      .set("Authorization", `Bearer ${loginRes.body.token}`);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it("keeps real doctor login and mutations working identically", async () => {
    const doc = await doctorModel.create({
      name: "Dr. Real Doctor",
      email: "real.doctor@clinic.com",
      password: await bcrypt.hash("password123", 10),
      image: "img",
      speciality: "General Physician",
      degree: "MBBS",
      experience: "5 Years",
      about: "Real doctor",
      available: true,
      fees: 10000,
      address: { line1: "1", line2: "2" },
      date: Date.now(),
    });

    const loginRes = await request(app)
      .post("/api/doctor/login")
      .send({ email: "real.doctor@clinic.com", password: "password123" });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.doctor.isDemo).toBe(false);

    const updateRes = await request(app)
      .post("/api/doctor/update-profile")
      .set("Authorization", `Bearer ${loginRes.body.token}`)
      .send({ fees: 15000, address: { line1: "New", line2: "Addr" }, available: false });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect((await doctorModel.findById(doc._id)).fees).toBe(15000);
  });
});
