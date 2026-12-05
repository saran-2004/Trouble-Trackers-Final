import "./config/env.js"; // loads .env and checks required variables first
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pathToFileURL } from "node:url";

// routes
import complaintRoutes from "./routes/complaints.js";
import notificationRoutes from "./routes/notifications.js";
import userRoutes from "./routes/users.js";
import authRoutes from "./routes/auth.js";
import imageUploadRoutes from "./routes/imageupload.js";
import { emailProvider } from "./utils/sendEmail.js";
import { classifierInfo } from "./services/ai/classifier.js";

const app = express();

// Render (and most hosts) put a load balancer in front of the app.
// Trusting one proxy hop makes req.ip the real client IP, which the
// login rate limiter needs, and lets Express know the request was HTTPS.
app.set("trust proxy", 1);

// ---- CORS ----
// FRONTEND_URL can hold one URL or a comma-separated list, e.g.
// "https://trouble-trackers.vercel.app,http://localhost:5173"
const allowedOrigins = process.env.FRONTEND_URL.split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    // Requests with no Origin header (curl, health checks, server-to-server) are allowed
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  credentials: true, // allow the refresh-token cookie to be sent
  optionsSuccessStatus: 200,
  // Every API call sends an Authorization header, so the browser first sends an
  // OPTIONS "preflight" request. Without maxAge it repeats that preflight almost
  // every time, doubling the number of round trips. Let it cache the answer
  // (browsers cap this at 2 hours in Chrome, 24 hours in Firefox).
  maxAge: 86400,
};

app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json());

// ---- Health check (used by Render and for a quick "is it up?" test) ----
app.get("/api/health", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? "ok" : "degraded",
    database: dbConnected ? "connected" : "disconnected",
    uptimeSeconds: Math.round(process.uptime()),
    // Which complaint classifier is active, e.g. "gemini (gemini-3.5-flash-lite)" (never the key)
    classifier: classifierInfo(),
  });
});

// routes
app.use("/api/complaints", complaintRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/images", imageUploadRoutes);

// ---- 404 for unknown API routes ----
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// ---- Central error handler (must have 4 arguments) ----
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.message?.includes("not allowed by CORS")) {
    return res.status(403).json({ message: err.message });
  }
  // Bad upload (file too big, too many files, wrong type) is the client's fault: 400, not 500
  if (err.name === "MulterError" || err.isUploadError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Each image must be under 5MB."
        : err.code === "LIMIT_UNEXPECTED_FILE" || err.code === "LIMIT_FILE_COUNT"
          ? "You can upload at most 5 images, in the \"images\" field."
          : err.message;
    return res.status(400).json({ message });
  }
  // Malformed JSON body
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body is not valid JSON." });
  }
  console.error(err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    message: status === 500 ? "Internal server error" : err.message,
  });
});

// config
const PORT = process.env.PORT || 5000;

// connect DB + start server.
// Only when this file is run directly (`node app.js` / `npm start`).
// Tests import the app instead and connect to their own test database.
const isMainModule = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
      console.log("Connected to MongoDB");
      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
        console.log(`Email provider: ${emailProvider() || "none (emails are skipped)"}`);
        console.log(`Complaint classifier: ${classifierInfo()}`);
      });
    })
    .catch((err) => {
      // Exit so the host (Render) marks the deploy as failed and restarts it
      console.error("MongoDB connection error:", err.message);
      process.exit(1);
    });
}

export default app;
