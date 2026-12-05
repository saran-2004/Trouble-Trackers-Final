// models/Complaint.js

import mongoose from "mongoose";
import { DOMAINS, PRIORITIES } from "../services/ai/categories.js";

// What the AI (or the keyword fallback) said about the complaint at creation.
// Kept separate from `domain`, which is what the student finally chose, so
// admins can see when a student overrode the suggestion.
const AIInsightSchema = new mongoose.Schema(
  {
    domain: { type: String, enum: DOMAINS },
    priority: { type: String, enum: PRIORITIES },
    summary: { type: String, maxlength: 200 },
    tags: [{ type: String, maxlength: 30 }],
    confidence: { type: Number, min: 0, max: 1 },
    source: { type: String, enum: ["ai", "keywords"] },
    model: { type: String, default: null },
    classifiedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ComplaintSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    domain: {
      type: String,
      enum: DOMAINS,
      required: true,
    },

    // Updated from [String] to store structural ImageKit metadata objects
    images: [
      {
        url: { type: String, required: true },
        fileId: { type: String, required: true }
      }
    ],

    status: {
      type: String,
      enum: ["pending", "in-progress", "resolved", "rejected"],
      default: "pending",
    },

    votedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Priority used for sorting on the admin dashboards (from the AI insight)
    priority: {
      type: String,
      enum: PRIORITIES,
      default: "medium",
    },

    ai: {
      type: AIInsightSchema,
      default: null,
    },

    // Another open complaint that looks like the same problem (any student)
    possibleDuplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Complaint",
      default: null,
    },

    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,

    toJSON: {
      virtuals: true,
    },

    toObject: {
      virtuals: true,
    },
  }
);

ComplaintSchema.virtual("votes").get(function () {
  // Safe when votedBy was not selected (e.g. a populated partial document)
  return this.votedBy?.length ?? 0;
});

// Indexes for the queries the dashboards run on every load:
// - list newest first (GET /api/complaints)
// - a student's own recent complaints (daily limit + duplicate check)
ComplaintSchema.index({ createdAt: -1 });
ComplaintSchema.index({ submittedBy: 1, createdAt: -1 });

export default mongoose.model("Complaint", ComplaintSchema);