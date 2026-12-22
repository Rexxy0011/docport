import jwt from "jsonwebtoken";

const isDemoEnabled = () =>
  process.env.ENABLE_DEMO_ADMIN === "true" ||
  process.env.ENABLE_DEMO_DOCTOR === "true";

const authDoctor = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ success: false, message: "Not authorized" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded?.id || decoded.role !== "doctor") {
      return res
        .status(401)
        .json({ success: false, message: "Not authorized" });
    }

    const isDemo = decoded.isDemo === true;
    if (isDemo && !isDemoEnabled()) {
      return res
        .status(401)
        .json({ success: false, message: "Demo doctor mode is disabled" });
    }

    req.user = {
      id: String(decoded.id),
      role: "doctor",
      isDemo,
    };
    req.docId = decoded.id;
    if (!req.body) req.body = {};
    req.body.docId = decoded.id;

    next();
  } catch (error) {
    console.log("Doctor auth error:", error);
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
};

export default authDoctor;
