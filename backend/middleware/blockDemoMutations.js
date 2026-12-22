import jwt from "jsonwebtoken";

const SAFE_READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const buildDemoReadOnlyResponse = (role) => ({
  success: false,
  code: "DEMO_READ_ONLY",
  message:
    role === "doctor"
      ? "Demo Doctor mode is read-only. Changes are disabled."
      : "Demo Admin mode is read-only. Changes are disabled.",
});

export const DEMO_READ_ONLY_RESPONSE = buildDemoReadOnlyResponse("admin");

const getDemoContext = (req) => {
  if (req.user?.isDemo === true) {
    return { isDemo: true, role: req.user.role || "admin" };
  }

  // Fallback for shared/public mutating routes (e.g. password reset, uploads, payments)
  // where authAdmin/authDoctor has not populated req.user.
  const authHeader = req.headers?.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { isDemo: false, role: null };
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded?.isDemo === true) {
      return { isDemo: true, role: decoded.role || "admin" };
    }
    return { isDemo: false, role: null };
  } catch {
    return { isDemo: false, role: null };
  }
};

export const createBlockDemoMutations = ({ allowedPaths = [] } = {}) => {
  const allowedSet = new Set(allowedPaths);

  return (req, res, next) => {
    if (SAFE_READ_METHODS.has(req.method.toUpperCase())) {
      return next();
    }

    if (allowedSet.has(req.path)) {
      return next();
    }

    const demo = getDemoContext(req);
    if (demo.isDemo) {
      return res.status(403).json(buildDemoReadOnlyResponse(demo.role));
    }

    return next();
  };
};

const blockDemoMutations = createBlockDemoMutations({
  allowedPaths: ["/logout"],
});

export default blockDemoMutations;
