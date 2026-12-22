import validator from "validator";
import bcrypt from "bcrypt";
import { v2 as cloudinary } from "cloudinary";
import doctorModel from "../models/doctorModel.js";
import jwt from "jsonwebtoken";
import appointmentModel from "../models/appointmentModel.js";
import userModel from "../models/userModel.js";
import adminModel from "../models/adminModel.js";
import ensureDemoSeedData from "../utils/seedDemoData.js";

const TOKEN_TTL = "7d";
const DEMO_TOKEN_TTL = "2h";
const DEMO_ADMIN_EMAIL = "demo-admin@docport.com";
const GENERIC_ERROR = "Something went wrong";

const addDoctor = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      speciality,
      degree,
      experience,
      about,
      fees,
      address,
    } = req.body;
    const imageFile = req.file;

    if (
      !name ||
      !email ||
      !password ||
      !speciality ||
      !degree ||
      !experience ||
      !about ||
      !fees ||
      !address ||
      !imageFile
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Missing details" });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!validator.isEmail(normalizedEmail)) {
      return res
        .status(400)
        .json({ success: false, message: "Please enter a valid email" });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ success: false, message: "Please enter a strong password" });
    }

    let parsedAddress;
    try {
      parsedAddress = typeof address === "string" ? JSON.parse(address) : address;
    } catch {
      return res
        .status(400)
        .json({ success: false, message: "Invalid address format" });
    }

    const existing = await doctorModel.findOne({ email: normalizedEmail });
    if (existing) {
      return res
        .status(409)
        .json({ success: false, message: "Doctor email already registered" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const imageUpload = await cloudinary.uploader.upload(imageFile.path, {
      resource_type: "image",
    });

    await doctorModel.create({
      name,
      email: normalizedEmail,
      image: imageUpload.secure_url,
      password: hashedPassword,
      speciality,
      degree,
      experience,
      about,
      fees,
      address: parsedAddress,
      date: Date.now(),
    });

    res.json({ success: true, message: "Doctor Added" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      !email ||
      email.trim().toLowerCase() !==
        process.env.ADMIN_EMAIL?.trim().toLowerCase() ||
      password !== process.env.ADMIN_PASSWORD
    ) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { role: "admin", isDemo: false },
      process.env.JWT_SECRET,
      {
        expiresIn: TOKEN_TTL,
      }
    );
    res.json({
      success: true,
      token,
      admin: { role: "admin", isDemo: false },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const demoLoginAdmin = async (req, res) => {
  try {
    if (process.env.ENABLE_DEMO_ADMIN !== "true") {
      return res.status(403).json({
        success: false,
        message: "Demo Admin mode is currently disabled",
      });
    }

    const demoAdmin = await adminModel.findOneAndUpdate(
      { email: DEMO_ADMIN_EMAIL },
      {
        $setOnInsert: {
          name: "Demo Admin",
          email: DEMO_ADMIN_EMAIL,
          role: "admin",
          isDemo: true,
        },
      },
      { upsert: true, new: true }
    );

    if (!demoAdmin || demoAdmin.isDemo !== true) {
      return res.status(403).json({
        success: false,
        message: "Demo Admin account is unavailable",
      });
    }

    // Populate clean, non-sensitive demo data only if the database is empty.
    await ensureDemoSeedData();

    const token = jwt.sign(
      {
        id: String(demoAdmin._id),
        email: demoAdmin.email,
        role: "admin",
        isDemo: true,
      },
      process.env.JWT_SECRET,
      { expiresIn: DEMO_TOKEN_TTL }
    );

    return res.json({
      success: true,
      token,
      admin: {
        id: String(demoAdmin._id),
        name: demoAdmin.name,
        email: demoAdmin.email,
        role: "admin",
        isDemo: true,
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const getAdminSession = async (req, res) => {
  return res.json({
    success: true,
    admin: {
      id: req.user?.id || null,
      name: req.user?.name || "Admin",
      email: req.user?.isDemo ? req.user?.email || DEMO_ADMIN_EMAIL : null,
      role: "admin",
      isDemo: req.user?.isDemo === true,
    },
  });
};

const logoutAdmin = async (req, res) => {
  return res.json({ success: true, message: "Logged out" });
};

const allDoctors = async (req, res) => {
  try {
    const doctors = await doctorModel.find({}).select("-password");
    res.json({ success: true, doctors });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const AppointmentsAdmin = async (req, res) => {
  try {
    const appointments = await appointmentModel.find({});
    res.json({ success: true, appointments });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const appointmentCancel = async (req, res) => {
  try {
    const { appointmentId } = req.body;

    const appointmentData = await appointmentModel.findById(appointmentId);
    if (!appointmentData) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    await appointmentModel.findByIdAndUpdate(appointmentId, {
      cancelled: true,
    });

    const { docId, slotDate, slotTime } = appointmentData;
    await doctorModel.findByIdAndUpdate(docId, {
      $pull: { [`slots_booked.${slotDate}`]: slotTime },
    });

    res.json({ success: true, message: "Appointment Cancelled" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const adminDashboard = async (req, res) => {
  try {
    const [doctors, users, appointments] = await Promise.all([
      doctorModel.countDocuments({}),
      userModel.countDocuments({}),
      appointmentModel.find({}).sort({ date: -1 }).limit(5),
    ]);

    const totalAppointments = await appointmentModel.countDocuments({});

    const dashData = {
      doctors,
      appointment: totalAppointments,
      patients: users,
      latestAppointments: appointments,
    };

    res.json({ success: true, dashData });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

export {
  addDoctor,
  loginAdmin,
  demoLoginAdmin,
  getAdminSession,
  logoutAdmin,
  allDoctors,
  AppointmentsAdmin,
  appointmentCancel,
  adminDashboard,
};
