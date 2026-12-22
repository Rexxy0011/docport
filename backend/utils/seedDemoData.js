import crypto from "crypto";
import bcrypt from "bcrypt";
import doctorModel from "../models/doctorModel.js";
import userModel from "../models/userModel.js";
import appointmentModel from "../models/appointmentModel.js";

const buildAvatarDataUri = (initials, bgColor) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="${bgColor}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="54" font-weight="600">${initials}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
};

const formatSlotDate = (daysOffset) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

/**
 * Seeds clean, realistic, non-sensitive demo records ONLY when the database
 * has no doctors, users, or appointments. Never overwrites existing real data.
 */
export const ensureDemoSeedData = async () => {
  const [doctorCount, userCount, appointmentCount] = await Promise.all([
    doctorModel.countDocuments({}),
    userModel.countDocuments({}),
    appointmentModel.countDocuments({}),
  ]);

  if (doctorCount > 0 || userCount > 0 || appointmentCount > 0) {
    return { seeded: false };
  }

  const randomHash = await bcrypt.hash(
    crypto.randomBytes(24).toString("hex"),
    10
  );
  const now = Date.now();
  const upcomingDateA = formatSlotDate(1);
  const upcomingDateB = formatSlotDate(2);
  const pastDate = formatSlotDate(-2);

  const doctors = await doctorModel.insertMany([
    {
      name: "Dr. Amaka Okafor",
      email: "amaka.okafor.demo@docport.example",
      password: randomHash,
      image: buildAvatarDataUri("AO", "#4F46E5"),
      speciality: "General Physician",
      degree: "MBBS, FWACP",
      experience: "8 Years",
      about:
        "Preventive medicine and primary care specialist focused on evidence-based outpatient care.",
      available: true,
      fees: 15000,
      address: { line1: "14 Victoria Island Way", line2: "Lagos" },
      date: now - 86400000 * 10,
      slots_booked: { [upcomingDateA]: ["10:00", "11:30"] },
    },
    {
      name: "Dr. Ibrahim Bello",
      email: "ibrahim.bello.demo@docport.example",
      password: randomHash,
      image: buildAvatarDataUri("IB", "#0D9488"),
      speciality: "Dermatologist",
      degree: "MBBS, FMCP",
      experience: "6 Years",
      about:
        "Clinical dermatologist treating eczema, acne, and chronic skin conditions for adults and teens.",
      available: true,
      fees: 20000,
      address: { line1: "28 Admiralty Road", line2: "Lekki Phase 1, Lagos" },
      date: now - 86400000 * 8,
      slots_booked: { [upcomingDateB]: ["14:00"] },
    },
    {
      name: "Dr. Chisom Nwosu",
      email: "chisom.nwosu.demo@docport.example",
      password: randomHash,
      image: buildAvatarDataUri("CN", "#2563EB"),
      speciality: "Pediatrician",
      degree: "MBBS, MWACP",
      experience: "5 Years",
      about:
        "Pediatric specialist dedicated to child wellness, immunizations, and family health guidance.",
      available: false,
      fees: 18000,
      address: { line1: "7 Isaac John Street", line2: "Ikeja GRA, Lagos" },
      date: now - 86400000 * 5,
      slots_booked: {},
    },
  ]);

  const users = await userModel.insertMany([
    {
      name: "Tomiwa Adeyemi",
      email: "tomiwa.demo@docport.example",
      password: randomHash,
      image: buildAvatarDataUri("TA", "#6366F1"),
      address: { line1: "19 Bode Thomas St", line2: "Surulere, Lagos" },
      gender: "Male",
      dob: "1994-04-12",
      phone: "0800-000-0101",
    },
    {
      name: "Zainab Musa",
      email: "zainab.demo@docport.example",
      password: randomHash,
      image: buildAvatarDataUri("ZM", "#EC4899"),
      address: { line1: "5 Herbert Macaulay Way", line2: "Yaba, Lagos" },
      gender: "Female",
      dob: "1998-09-23",
      phone: "0800-000-0102",
    },
    {
      name: "David Eze",
      email: "david.demo@docport.example",
      password: randomHash,
      image: buildAvatarDataUri("DE", "#14B8A6"),
      address: { line1: "42 Awolowo Road", line2: "Ikoyi, Lagos" },
      gender: "Male",
      dob: "1986-01-17",
      phone: "0800-000-0103",
    },
  ]);

  const snapshotDoc = (doc) => {
    const obj = doc.toObject();
    delete obj.password;
    delete obj.slots_booked;
    return obj;
  };

  const snapshotUser = (user) => {
    const obj = user.toObject();
    delete obj.password;
    delete obj.resetOtp;
    delete obj.resetOtpExpireAt;
    return obj;
  };

  await appointmentModel.insertMany([
    {
      userId: String(users[0]._id),
      docId: String(doctors[0]._id),
      slotDate: upcomingDateA,
      slotTime: "10:00",
      userData: snapshotUser(users[0]),
      docData: snapshotDoc(doctors[0]),
      amount: doctors[0].fees,
      date: now - 3600000 * 2,
      paymentMethod: "online",
      payment: true,
      cancelled: false,
      isCompleted: false,
    },
    {
      userId: String(users[1]._id),
      docId: String(doctors[0]._id),
      slotDate: upcomingDateA,
      slotTime: "11:30",
      userData: snapshotUser(users[1]),
      docData: snapshotDoc(doctors[0]),
      amount: doctors[0].fees,
      date: now - 3600000 * 5,
      paymentMethod: "cash",
      payment: false,
      cancelled: false,
      isCompleted: false,
    },
    {
      userId: String(users[2]._id),
      docId: String(doctors[1]._id),
      slotDate: upcomingDateB,
      slotTime: "14:00",
      userData: snapshotUser(users[2]),
      docData: snapshotDoc(doctors[1]),
      amount: doctors[1].fees,
      date: now - 3600000 * 12,
      paymentMethod: "online",
      payment: true,
      cancelled: false,
      isCompleted: true,
    },
    {
      userId: String(users[0]._id),
      docId: String(doctors[2]._id),
      slotDate: pastDate,
      slotTime: "15:00",
      userData: snapshotUser(users[0]),
      docData: snapshotDoc(doctors[2]),
      amount: doctors[2].fees,
      date: now - 86400000 * 2,
      paymentMethod: "cash",
      payment: false,
      cancelled: true,
      isCompleted: false,
    },
  ]);

  return { seeded: true };
};

export default ensureDemoSeedData;
