import doctorModel from "../models/doctorModel.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import AppointmentModel from "../models/appointmentModel.js";
import sweepExpiredOnlineBookings from "../utils/sweepExpiredBookings.js";
import ensureDemoSeedData from "../utils/seedDemoData.js";

const TOKEN_TTL = "7d";
const DEMO_TOKEN_TTL = "2h";
const GENERIC_ERROR = "Something went wrong";

const isDemoDoctorEnabled = () =>
  process.env.ENABLE_DEMO_ADMIN === "true" ||
  process.env.ENABLE_DEMO_DOCTOR === "true";

const changeAvailability = async (req, res) => {
  try {
    const { docId } = req.body;

    const docData = await doctorModel.findById(docId);
    if (!docData) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }
    await doctorModel.findByIdAndUpdate(docId, {
      available: !docData.available,
    });

    res.json({ success: true, message: "Availability Changed" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const doctorList = async (req, res) => {
  try {
    await sweepExpiredOnlineBookings();
    const doctors = await doctorModel.find({}).select(["-password", "-email"]);

    res.json({ success: true, doctors });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const loginDoctor = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Missing credentials" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const doctor = await doctorModel.findOne({ email: normalizedEmail });
    if (!doctor) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, doctor.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: doctor._id, role: "doctor", isDemo: false },
      process.env.JWT_SECRET,
      {
        expiresIn: TOKEN_TTL,
      }
    );

    res.json({
      success: true,
      token,
      doctor: {
        id: String(doctor._id),
        name: doctor.name,
        role: "doctor",
        isDemo: false,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const demoLoginDoctor = async (req, res) => {
  try {
    if (!isDemoDoctorEnabled()) {
      return res.status(403).json({
        success: false,
        message: "Demo Doctor mode is currently disabled",
      });
    }

    // Seed clean non-sensitive demo data only if the database is empty.
    await ensureDemoSeedData();

    // Pick a doctor with existing appointments so the demo dashboard is rich,
    // without creating a fake doctor that would appear on the public booking page.
    let demoDoctor = null;
    const topByAppointments = await AppointmentModel.aggregate([
      { $group: { _id: "$docId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    for (const entry of topByAppointments) {
      if (!entry?._id) continue;
      const candidate = await doctorModel
        .findById(entry._id)
        .select("-password");
      if (candidate) {
        demoDoctor = candidate;
        break;
      }
    }

    if (!demoDoctor) {
      demoDoctor = await doctorModel
        .findOne({})
        .sort({ date: 1 })
        .select("-password");
    }

    if (!demoDoctor) {
      return res.status(404).json({
        success: false,
        message: "No doctor profile available for demo mode",
      });
    }

    const token = jwt.sign(
      {
        id: String(demoDoctor._id),
        role: "doctor",
        isDemo: true,
      },
      process.env.JWT_SECRET,
      { expiresIn: DEMO_TOKEN_TTL }
    );

    return res.json({
      success: true,
      token,
      doctor: {
        id: String(demoDoctor._id),
        name: demoDoctor.name,
        speciality: demoDoctor.speciality,
        role: "doctor",
        isDemo: true,
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const getDoctorSession = async (req, res) => {
  return res.json({
    success: true,
    doctor: {
      id: req.user?.id || null,
      role: "doctor",
      isDemo: req.user?.isDemo === true,
    },
  });
};

const logoutDoctor = async (req, res) => {
  return res.json({ success: true, message: "Logged out" });
};

const appointmentsDoctor = async (req, res) => {
  try {
    const { docId } = req.body;

    const appointments = await AppointmentModel.find({ docId });

    res.json({ success: true, appointments });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const appointmentComplete = async (req, res) => {
  try {
    const { docId, appointmentId } = req.body;

    const appointmentData = await AppointmentModel.findById(appointmentId);
    if (!appointmentData || String(appointmentData.docId) !== String(docId)) {
      return res
        .status(403)
        .json({ success: false, message: "Mark failed" });
    }

    await AppointmentModel.findByIdAndUpdate(appointmentId, {
      isCompleted: true,
    });
    return res.json({ success: true, message: "Appointment completed" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const appointmentCancel = async (req, res) => {
  try {
    const { docId, appointmentId } = req.body;

    const appointmentData = await AppointmentModel.findById(appointmentId);
    if (!appointmentData || String(appointmentData.docId) !== String(docId)) {
      return res
        .status(403)
        .json({ success: false, message: "Cancellation Failed" });
    }

    await AppointmentModel.findByIdAndUpdate(appointmentId, {
      cancelled: true,
    });

    const { slotDate, slotTime } = appointmentData;
    await doctorModel.findByIdAndUpdate(docId, {
      $pull: { [`slots_booked.${slotDate}`]: slotTime },
    });

    return res.json({ success: true, message: "Appointment cancelled" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const doctorDashboard = async (req, res) => {
  try {
    const { docId } = req.body;

    const appointments = await AppointmentModel.find({ docId });
    let earnings = 0;

    appointments.forEach((item) => {
      if (!item.cancelled && (item.isCompleted || item.payment)) {
        earnings += item.amount;
      }
    });

    const patients = [];
    appointments.forEach((item) => {
      if (!patients.includes(item.userId)) {
        patients.push(item.userId);
      }
    });

    const dashData = {
      earnings,
      appointments: appointments.length,
      patients: patients.length,
      latestAppointments: [...appointments].reverse().slice(0, 5),
    };

    res.json({ success: true, dashData });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const doctorProfile = async (req, res) => {
  try {
    const { docId } = req.body;

    const profileData = await doctorModel.findById(docId).select("-password");

    res.json({ success: true, profileData });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const updateDoctorProfile = async (req, res) => {
  try {
    const { docId, fees, address, available } = req.body;

    await doctorModel.findByIdAndUpdate(docId, {
      fees,
      address,
      available,
    });

    res.json({ success: true, message: "Profile Updated Successfully" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

export {
  changeAvailability,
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
};
