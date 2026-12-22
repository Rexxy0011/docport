import jwt from "jsonwebtoken";
import adminModel from "../models/adminModel.js";

const authAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ success: false, message: "Not authorized" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded || decoded.role !== "admin") {
      return res
        .status(401)
        .json({ success: false, message: "Not authorized" });
    }

    if (decoded.isDemo === true) {
      if (process.env.ENABLE_DEMO_ADMIN !== "true") {
        return res
          .status(401)
          .json({ success: false, message: "Demo admin mode is disabled" });
      }

      if (decoded.id) {
        const demoRecord = await adminModel
          .findById(decoded.id)
          .select("name email role isDemo");
        if (!demoRecord || demoRecord.isDemo !== true) {
          return res
            .status(401)
            .json({ success: false, message: "Invalid demo admin session" });
        }
        req.user = {
          id: String(demoRecord._id),
          name: demoRecord.name,
          email: demoRecord.email,
          role: "admin",
          isDemo: true,
        };
      } else {
        req.user = {
          id: null,
          name: "Demo Admin",
          email: decoded.email || "demo-admin@docport.com",
          role: "admin",
          isDemo: true,
        };
      }
    } else {
      req.user = {
        id: null,
        name: "Admin",
        email: process.env.ADMIN_EMAIL || null,
        role: "admin",
        isDemo: false,
      };
    }

    next();
  } catch (error) {
    console.log("Admin auth error:", error);
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
};

export default authAdmin;
