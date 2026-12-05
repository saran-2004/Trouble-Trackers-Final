// testEmail.js
import dotenv from "dotenv";
dotenv.config(); // Load variables from .env file

import { sendEmail } from "../utils/sendEmail.js";

// 🧾 Step 1: Check if environment variables are loaded properly
console.log("🔍 Checking environment variables...");
console.log("BREVO_API_KEY:", process.env.BREVO_API_KEY ? "✅ Loaded" : "❌ Missing");
console.log("EMAIL_FROM:", process.env.EMAIL_FROM || "❌ Not found");
console.log("EMAIL_USER (Gmail fallback):", process.env.EMAIL_USER || "not set");

// 🧾 Step 2: Define recipient and message
const testEmail = async () => {
  const recipient = process.argv[2] || "your_other_email@gmail.com"; // 👈 or run: node scripts/testEmail.js you@example.com
  const subject = "Test Email from Hostel Management System";
  const message = `
  Hello!

  This is a test email from your Hostel Complaint Management System.
  If you are reading this, your email setup works perfectly! 🎉

  Regards,
  Hostel Management Bot
  `;

  try {
    console.log("📨 Sending test email...");
    const sent = await sendEmail(recipient, subject, message);
    console.log(sent ? "✅ Test email sent successfully!" : "❌ Email was not sent, see the log above");
  } catch (error) {
    console.error("❌ Failed to send test email:", error);
  }
};

// Run the test
testEmail();
