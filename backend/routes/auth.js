import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";

import User from "../models/User.js";
import { refreshCookieOptions, REFRESH_COOKIE_MAX_AGE } from "../config/cookies.js";

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.REFRESH_SECRET;

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET not set");
  process.exit(1);
}

if (!process.env.REFRESH_SECRET) {
  console.error("REFRESH_SECRET not set");
  process.exit(1);
}

// Rate limiter: max 10 FAILED login attempts per 15 minutes, per IP.
// Successful logins are not counted: a whole hostel can share one public IP
// (campus Wi-Fi / NAT), and counting every login would lock everyone out
// after the 10th student signed in. Password guessing is still limited.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  skipSuccessfulRequests: true,
  message: { message: "Too many login attempts. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/auth/login
router.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};

  // Validate input first, so a bad request is a clear 400 instead of a crash (500)
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  try {
    // find user using normalized email
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    // check if user exists
    if (!user) {
      return res.status(400).json({
        message: "Invalid credentials.",
      });
    }

    // check if account is active
    if (user.status && user.status !== "active") {
      return res.status(403).json({
        message: "Your account is inactive. Please contact administration.",
      });
    }

    // compare entered password with hashed password
    const isMatch = await bcrypt.compare(password, user.passwordHash);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid credentials.",
      });
    }

    // create JWT payload including tokenVersion
    const payload = {
      user: {
        _id: user._id,
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
    };

    // 1. Generate short-lived access token (15 minutes)
    const accessToken = jwt.sign(payload, JWT_SECRET, {
      expiresIn: "15m",
    });

    // 2. Generate long-lived refresh token (7 days)
    const refreshToken = jwt.sign(payload, REFRESH_SECRET, {
      expiresIn: "7d",
    });

    // 3. Attach refresh token inside an httpOnly cookie
    //    (see config/cookies.js for why SameSite=None is needed in production)
    res.cookie("refreshToken", refreshToken, {
      ...refreshCookieOptions,
      maxAge: REFRESH_COOKIE_MAX_AGE,
    });

    // send response with access token and basic profile metadata
    res.json({
      accessToken,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        category: user.category,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Server error",
    });
  }
});

// POST /api/auth/refresh
router.post("/refresh", async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({ message: "Refresh token missing." });
    }

    // Verify the refresh token's signature and expiry
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, REFRESH_SECRET);
    } catch {
      return res.status(401).json({ message: "Invalid or expired refresh token." });
    }

    // Re-fetch the user to check the token has not been revoked
    const user = await User.findById(decoded.user?._id);

    // Reject if the token has been invalidated (password change, deactivation, deleted user)
    if (!user || user.status !== "active" || user.tokenVersion !== decoded.user.tokenVersion) {
      return res.status(401).json({ message: "Refresh token has been revoked." });
    }

    const newPayload = {
      user: {
        _id: user._id,
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
    };

    const accessToken = jwt.sign(newPayload, JWT_SECRET, { expiresIn: "15m" });
    res.json({ accessToken });
  } catch (err) {
    console.error("Refresh error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  // Clear cookie mapping footprint cleanly
  // Options must match the ones used when the cookie was set, or the browser keeps it
  res.clearCookie("refreshToken", refreshCookieOptions);

  res.json({ message: "Logged out successfully" });
});

export default router;
