// Spreads complaint dates over the last 13 days so the analytics charts
// (complaints over time, average resolution time) look like a real hostel.
// Freshly seeded or demo data is otherwise all created "today".
//
// Demo / screenshot data only. Do NOT run it on real data.
//   MONGO_URI=... node scripts/spreadDemoDates.js

import "dotenv/config";
import mongoose from "mongoose";

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

await mongoose.connect(process.env.MONGO_URI);
const complaints = mongoose.connection.collection("complaints");

const all = await complaints.find({}, { projection: { status: 1 } }).sort({ createdAt: 1 }).toArray();
const now = Date.now();

for (const [i, c] of all.entries()) {
  // older complaints first, newest within the last day; a few hours of jitter
  const daysAgo = Math.round(((all.length - 1 - i) / Math.max(all.length - 1, 1)) * 12);
  const createdAt = new Date(now - daysAgo * DAY - ((i * 5) % 9) * HOUR - HOUR);
  const update = { createdAt, updatedAt: createdAt };
  if (c.status === "resolved") {
    // resolved somewhere between 6 hours and 3 days later, never in the future
    update.resolvedAt = new Date(Math.min(createdAt.getTime() + (6 + ((i * 17) % 66)) * HOUR, now - HOUR / 2));
    update.updatedAt = update.resolvedAt;
  }
  await complaints.updateOne({ _id: c._id }, { $set: update });
}

console.log(`spread ${all.length} complaints over the last ${Math.min(all.length, 13)} days`);
await mongoose.disconnect();
