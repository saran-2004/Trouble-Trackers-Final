import express from "express";
import mongoose from "mongoose";

import Complaint from "../models/Complaint.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";

import authMiddleware from "../middleware/auth.js";
import adminMiddleware from "../middleware/admin.js";

import { sendEmail } from "../utils/sendEmail.js";
import imagekit from "../utils/imagekit.js";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

import { DOMAINS } from "../services/ai/categories.js";
import { classifyComplaint } from "../services/ai/classifier.js";
import { findPossibleDuplicate } from "../services/ai/duplicates.js";

const router = express.Router();

const STATUSES = ["pending", "in-progress", "resolved", "rejected"];
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const isNonEmptyString = (v) => typeof v === "string" && v.trim().length > 0;

// The linked possible duplicate: only its title and status. lean = plain object,
// so the "votes" virtual (which needs votedBy) does not run on the partial doc.
const DUPLICATE_POPULATE = { path: "possibleDuplicateOf", select: "title status", options: { lean: true } };

// Students can see other students' complaints (community feed + voting),
// but only staff may see who submitted them in full. Students get the
// submitter's name only, never their email.
const submitterFields = (req) =>
  ["admin", "superadmin"].includes(req.user?.role) ? "name email" : "name";

// Get all complaints (Paginated)
router.get("/", authMiddleware, async (req, res) => {
  try {
    // Parse pagination parameters with safe defaults
    const page = parseInt(req.query.page, 10) || 1;
    // Cap the page size so one request can't pull the whole collection
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    
    // Calculate the number of documents to skip
    const skip = (page - 1) * limit;

    // Run count and query in parallel for performance
    const [complaints, total] = await Promise.all([
      Complaint.find()
        .populate("submittedBy", submitterFields(req))
        .populate("assignedTo", "name email")
        .populate(DUPLICATE_POPULATE)
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 }), // Sort by newest first by default
      Complaint.countDocuments()
    ]);

    const totalPages = Math.ceil(total / limit);

    res.json({
      complaints,
      total,
      page,
      totalPages
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get the logged-in user's own complaints (all of them, newest first).
// Ownership comes from the verified JWT (req.userId), never from the client,
// so a student can only ever get their own list here. Must be declared before
// "/:id", otherwise Express would treat "mine" as a complaint id.
router.get("/mine", authMiddleware, async (req, res) => {
  try {
    const complaints = await Complaint.find({ submittedBy: req.userId })
      .populate("submittedBy", "name email")
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 });

    res.json(complaints);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ---- AI suggestion while the student types ----
// Rate limited per logged-in user (not per IP: a whole hostel shares one IP).
// 20 per minute is plenty for a debounced form and protects the free AI quota.
const suggestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.userId || ipKeyGenerator(req.ip),
  message: { message: "Too many suggestion requests. Please slow down." },
  standardHeaders: true,
  legacyHeaders: false,
});

const MIN_SUGGEST_CHARS = 10;

// POST /api/complaints/suggest  { title, description }
// -> { domain, priority, summary, tags, confidence, source }
router.post("/suggest", authMiddleware, suggestLimiter, async (req, res) => {
  const { title = "", description = "" } = req.body || {};
  if (typeof title !== "string" || typeof description !== "string") {
    return res.status(400).json({ message: "Title and description must be text." });
  }
  if (title.length > 150 || description.length > 2000) {
    return res.status(400).json({ message: "Title or description is too long." });
  }
  if ((title.trim() + description.trim()).length < MIN_SUGGEST_CHARS) {
    return res.status(400).json({ message: `Write at least ${MIN_SUGGEST_CHARS} characters to get a suggestion.` });
  }

  const result = await classifyComplaint({ title: title.trim(), description: description.trim() });
  const { domain, priority, summary, tags, confidence, source } = result;
  res.json({ domain, priority, summary, tags, confidence, source });
});

// Get complaint by ID
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid complaint ID." });
    }
    const complaint = await Complaint.findById(req.params.id)
      .populate("submittedBy", submitterFields(req))
      .populate("assignedTo", "name email")
      .populate(DUPLICATE_POPULATE);
    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }
    res.json(complaint);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create complaint
router.post("/", authMiddleware, async (req, res) => {
  try {
    const studentId = req.userId;
    const { title, description, domain, images } = req.body || {};

    // ---- validation: clear 400s instead of crashes ----
    if (!isNonEmptyString(title) || !isNonEmptyString(description)) {
      return res.status(400).json({ message: "Title and description are required." });
    }
    if (title.trim().length > 150) {
      return res.status(400).json({ message: "Title must be 150 characters or fewer." });
    }
    if (description.trim().length > 2000) {
      return res.status(400).json({ message: "Description must be 2000 characters or fewer." });
    }
    // Domain is optional: if the student leaves it empty, the AI suggestion is used
    if (domain !== undefined && domain !== null && domain !== "" && !DOMAINS.includes(domain)) {
      return res.status(400).json({ message: `Domain must be one of: ${DOMAINS.join(", ")}.` });
    }
    if (images !== undefined && (!Array.isArray(images) || images.length > 5)) {
      return res.status(400).json({ message: "Images must be a list of at most 5 uploaded images." });
    }

    const dailyLimit = 5;
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setUTCHours(0, 0, 0, 0);

    const complaintsToday = await Complaint.countDocuments({
      submittedBy: studentId,
      createdAt: { $gte: startOfToday },
    });

    if (complaintsToday >= dailyLimit) {
      return res.status(429).json({ message: `You have reached your daily limit of ${dailyLimit} complaints.` });
    }

    // Classify (AI with keyword fallback). Never throws; usually a cache hit
    // because the form already asked for a suggestion with the same text.
    const insight = await classifyComplaint({ title: title.trim(), description: description.trim() });
    const finalDomain = DOMAINS.includes(domain) ? domain : insight.domain;

    const recentComplaints = await Complaint.find({
      submittedBy: studentId,
      createdAt: { $gte: sevenDaysAgo },
    }).select("title description domain");

    const newTitle = title.trim().toLowerCase();
    const newDescription = description.trim().toLowerCase();

   const isDuplicate = recentComplaints.some((existingComplaint) => {
     const existingTitle = existingComplaint.title.trim().toLowerCase();
     const existingDescription = existingComplaint.description.trim().toLowerCase();
     return existingTitle === newTitle && existingDescription === newDescription && existingComplaint.domain === finalDomain;
   });

    if (isDuplicate) {
      return res.status(409).json({ message: "A very similar complaint has already been submitted recently." });
    }

    // Flag (never block) a similar open complaint from any student
    const duplicate = await findPossibleDuplicate({ title, description, domain: finalDomain }).catch((err) => {
      console.error("Duplicate check failed:", err.message);
      return null;
    });

    const complaint = new Complaint({
      title,
      description,
      domain: finalDomain,
      images,
      priority: insight.priority,
      ai: {
        domain: insight.domain,
        priority: insight.priority,
        summary: insight.summary,
        tags: insight.tags,
        confidence: insight.confidence,
        source: insight.source,
        model: insight.model,
      },
      possibleDuplicateOf: duplicate?.complaint._id ?? null,
      submittedBy: studentId,
      status: "pending",
      votedBy: [],
    });

    const newComplaint = await complaint.save();

    // Increment user statistics
    await User.findByIdAndUpdate(studentId, { $inc: { complaintsSubmitted: 1 } });

    const complaintIDShort = newComplaint._id.toString().slice(-6);
    const student = await User.findById(studentId);

    if (student?.email) {
      const emailSubject = `Complaint Received: #${complaintIDShort}`;
      const emailMessage = `Hi ${student.name},\n\nWe have successfully received your complaint "${newComplaint.title}".\n\nComplaint ID: ${newComplaint._id}\n\nHostel Management`;
      // Fire and forget: never wait for (or fail on) the email
      sendEmail(student.email, emailSubject, emailMessage);
    }

    await Notification.create({
      recipient: studentId,
      complaint: newComplaint._id,
      type: "success",
      title: `Complaint Submitted: #${complaintIDShort}`,
      message: `Your complaint "${newComplaint.title}" was successfully submitted.`,
      isRead: false,
    });

    res.status(201).json(newComplaint);
  } catch (err) {
    console.error("Error creating complaint:", err);
    res.status(400).json({ message: err.message });
  }
});

// Assign complaint
router.put("/:id/assign", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: "Invalid complaint ID." });
    const { assignee } = req.body || {};
    if (!assignee) return res.status(400).json({ message: "Assignee ID is required." });
    if (!mongoose.Types.ObjectId.isValid(assignee)) return res.status(400).json({ message: "Invalid format for assignee ID." });

    const assignedUser = await User.findById(assignee);
    if (!assignedUser) return res.status(404).json({ message: "Assigned user not found." });

    // Check if user is active
    if (assignedUser.status !== "active") {
      return res.status(400).json({ message: "Cannot assign to an inactive user." });
    }

    if (!["admin", "superadmin"].includes(assignedUser.role)) {
      return res.status(400).json({ message: "Cannot assign to non-admin user." });
    }

    const updatedComplaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      { assignedTo: assignee, status: "in-progress" },
      { new: true }
    );

    if (!updatedComplaint) return res.status(404).json({ message: "Complaint not found." });

    const submitterId = updatedComplaint.submittedBy.toString();
    const adminUsers = await User.find({ role: { $in: ["admin", "superadmin"] } });
    const adminIds = adminUsers.map((user) => user._id.toString());
    const uniqueRecipients = new Set([submitterId, assignee, req.userId, ...adminIds]);

    const assignedName = assignedUser?.name || "Staff";
    const notificationsToInsert = Array.from(uniqueRecipients).map((uid) => {
      let title = "Complaint Assigned";
      let message;
      if (uid === submitterId) {
        message = `Your complaint "${updatedComplaint.title}" has been assigned to ${assignedName} and is now in progress.`;
      } else if (uid === assignee) {
        title = "New Assignment Received";
        message = `You have been assigned complaint "${updatedComplaint.title}".`;
      } else {
        title = "Assignment Logged";
        message = `Complaint "${updatedComplaint.title}" has been assigned successfully.`;
      }
      return { recipient: uid, complaint: updatedComplaint._id, type: "warning", title, message, isRead: false };
    });

    await Notification.insertMany(notificationsToInsert);
    res.json(updatedComplaint);
  } catch (err) {
    console.error("Error assigning complaint:", err);
    res.status(500).json({ message: "Server error during assignment." });
  }
});

// Update complaint status
router.put("/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid complaint ID." });
    }
    const { status } = req.body || {};
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(", ")}.` });
    }
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: "Complaint not found" });

    const updateData = { status };
    if (status === "resolved") updateData.resolvedAt = new Date();

    const updatedComplaint = await Complaint.findByIdAndUpdate(req.params.id, updateData, { new: true });

    await Notification.create({
      recipient: complaint.submittedBy,
      complaint: complaint._id,
      type: status === "resolved" ? "success" : status === "rejected" ? "error" : "info",
      title: "Complaint Status Updated",
      message: `Your complaint "${complaint.title}" is now ${status}.`,
    });

    // Email the student only when the status actually changed
    if (complaint.status !== status) {
      const student = await User.findById(complaint.submittedBy).select("name email").catch(() => null);
      if (student?.email) {
        const complaintIDShort = complaint._id.toString().slice(-6);
        const emailSubject = `Complaint #${complaintIDShort} is now ${status}`;
        const emailMessage = `Hi ${student.name},\n\nYour complaint "${complaint.title}" is now ${status}.\n\nComplaint ID: ${complaint._id}\n\nHostel Management`;
        sendEmail(student.email, emailSubject, emailMessage);
      }
    }

    res.json(updatedComplaint);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Vote toggle
// Vote toggle (Fixed with logging and array safety check)
router.patch("/:id/vote", authMiddleware, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid complaint ID." });
    }
    const userId = req.userId;
    const votingUser = await User.findById(userId);
    if (!votingUser || votingUser.role !== "student") {
      return res.status(403).json({ message: "Only students may vote." });
    }

    // Try to add the vote atomically — only succeeds if not already present
    let updatedComplaint = await Complaint.findOneAndUpdate(
      { _id: req.params.id, votedBy: { $ne: userId } },
      { $addToSet: { votedBy: userId } },
      { new: true }
    );

    if (!updatedComplaint) {
      // Either not found, or already voted — try removing the vote atomically instead
      updatedComplaint = await Complaint.findOneAndUpdate(
        { _id: req.params.id, votedBy: userId },
        { $pull: { votedBy: userId } },
        { new: true }
      );
    }

    if (!updatedComplaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    res.json(updatedComplaint);
  } catch (err) {
    console.error("VOTE ROUTE ERROR:", err);
    res.status(500).json({ message: "Server error during vote operation." });
  }
});

// Update complaint (Ownership check & Field whitelist)
router.put("/:id", authMiddleware, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid complaint ID." });
    }
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: "Complaint not found" });

    // Ownership check
    if (complaint.submittedBy.toString() !== req.userId) {
      return res.status(403).json({ message: "Unauthorized: You can only edit your own complaints." });
    }

    // Field whitelist
    const { title, description, images } = req.body || {};
    const updateData = {};
    if (title !== undefined) {
      if (!isNonEmptyString(title)) return res.status(400).json({ message: "Title cannot be empty." });
      updateData.title = title;
    }
    if (description !== undefined) {
      if (!isNonEmptyString(description)) return res.status(400).json({ message: "Description cannot be empty." });
      updateData.description = description;
    }
    if (images !== undefined) {
      if (!Array.isArray(images) || images.length > 5) {
        return res.status(400).json({ message: "Images must be a list of at most 5 uploaded images." });
      }
      updateData.images = images;
    }

    const updatedComplaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    res.json(updatedComplaint);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete complaint
// Delete complaint
router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid complaint ID format." });
    }

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    // Loop through existing tracking profiles if cloud files are detected
    if (complaint.images && complaint.images.length > 0) {
      const deletePromises = complaint.images.map((img) => {
        if (img.fileId) {
          return imagekit.deleteFile(img.fileId);
        }
        return Promise.resolve();
      });

      // Execute clear requests concurrently
      // Using allSettled guarantees database pipeline complete clearance even if cloud deletions drop frames
      const deletionResults = await Promise.allSettled(deletePromises);
      
      // Optional logging for debug validation purposes
      deletionResults.forEach((result, idx) => {
        if (result.status === "rejected") {
          console.error(`Failed to delete asset image file: ${complaint.images[idx].fileId} — Error:`, result.reason);
        }
      });
    }

    // Safely remove the document item reference node from primary MongoDB cluster collection storage
    await Complaint.findByIdAndDelete(req.params.id);

    res.json({ message: "Complaint and all associated assets deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;