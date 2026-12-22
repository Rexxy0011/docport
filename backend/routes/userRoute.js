import express from "express";
import {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  bookAppointment,
  listAppointment,
  cancelAppointment,
  initiatePayment,
  verifyPayment,
  sendResetOtp,
  resetPassword,
} from "../controllers/userController.js";
import authUser from "../middleware/authUser.js";
import blockDemoMutations from "../middleware/blockDemoMutations.js";
import upload from "../middleware/multer.js";
import { createAuthLimiter } from "../middleware/rateLimiters.js";

const userRouter = express.Router();

userRouter.post("/register", createAuthLimiter(), registerUser);
userRouter.post("/login", createAuthLimiter(), loginUser);
userRouter.post(
  "/forgot-password",
  blockDemoMutations,
  createAuthLimiter(),
  sendResetOtp
);
userRouter.post(
  "/reset-password",
  blockDemoMutations,
  createAuthLimiter(),
  resetPassword
);
userRouter.post("/get-profile", authUser, getProfile);
userRouter.post("/book-appointment", blockDemoMutations, authUser, bookAppointment);
userRouter.get("/appointments", authUser, listAppointment);
userRouter.post(
  "/cancel-appointment",
  blockDemoMutations,
  authUser,
  cancelAppointment
);
userRouter.post(
  "/initiate-payment",
  blockDemoMutations,
  authUser,
  initiatePayment
);
userRouter.post(
  "/verify-payment",
  blockDemoMutations,
  authUser,
  verifyPayment
);

userRouter.post(
  "/update-profile",
  blockDemoMutations,
  authUser,
  upload.single("image"),
  updateProfile
);

export default userRouter;
