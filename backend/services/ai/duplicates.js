// Possible-duplicate check across ALL students (the existing check in the
// route only stops one student from submitting the exact same text twice).
//
// Idea: compare the words of the new complaint with the open complaints of the
// same domain from the last 14 days. If enough words overlap (Jaccard
// similarity), flag it for the admin. It never blocks submission: two students
// reporting the same broken pipe is useful information, not spam.

import Complaint from "../../models/Complaint.js";

const STOP_WORDS = new Set(
  ("a an the is are was were be been am i my me we our you your it its this that these those of in on at to for " +
    "from with and or but not no so very too there here has have had do does did can could will would should " +
    "please kindly sir madam room hostel since from also still again").split(" ")
);

export const tokens = (text) =>
  new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
  );

export const similarity = (a, b) => {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / (a.size + b.size - shared);
};

export const DUPLICATE_THRESHOLD = 0.45;
const LOOKBACK_DAYS = 14;

// Returns { complaint, score } for the most similar open complaint, or null
export const findPossibleDuplicate = async ({ title, description, domain }) => {
  const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const candidates = await Complaint.find({
    domain,
    status: { $in: ["pending", "in-progress"] },
    createdAt: { $gte: since },
  })
    .select("title description")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  const mine = tokens(`${title} ${description}`);
  let best = null;
  for (const c of candidates) {
    const score = similarity(mine, tokens(`${c.title} ${c.description}`));
    if (score >= DUPLICATE_THRESHOLD && (!best || score > best.score)) best = { complaint: c, score };
  }
  return best;
};
