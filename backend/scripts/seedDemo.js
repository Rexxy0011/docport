import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/mongodb.js";
import ensureDemoSeedData from "../utils/seedDemoData.js";

const run = async () => {
  await connectDB();
  const result = await ensureDemoSeedData();
  if (result.seeded) {
    console.log("Seeded clean demo data into empty database.");
  } else {
    console.log("Database already contains data; skipping demo seed.");
  }
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error("Failed to seed demo data:", err);
  process.exit(1);
});
