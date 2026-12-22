import rateLimit from "express-rate-limit";

// Per-route limiter for credential endpoints (login, register).
// Counts only failed attempts so valid logins during testing don't lock out a user.
export const createAuthLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many attempts. Please try again later.",
    },
  });

// Dedicated limiter for the 1-click demo login endpoint.
// Counts all requests (including successes) to prevent token-minting abuse.
export const createDemoLoginLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many demo login requests. Please try again later.",
    },
  });

export const authLimiter = createAuthLimiter();
