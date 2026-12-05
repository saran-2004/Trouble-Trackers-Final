import nodemailer from "nodemailer";

// How we send notification emails:
// 1. Brevo HTTP API (production). Render's free plan blocks SMTP ports,
//    but a normal HTTPS request on port 443 goes through fine.
// 2. Gmail SMTP via Nodemailer (local fallback), only if Brevo is not set up.
// 3. Neither configured: skip quietly.
//
// sendEmail never throws. An email problem is logged and must never
// break creating or updating a complaint.

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const TIMEOUT_MS = 10000;

// Trim pasted values: a stray space or newline in a Render env var breaks the key
const env = (name) => (process.env[name] || "").trim();

let gmailTransporter = null;

// Which provider is active, so the startup log shows it (never logs the key itself)
export const emailProvider = () => {
  if (env("BREVO_API_KEY") && env("EMAIL_FROM")) return "Brevo";
  if (env("EMAIL_USER") && env("EMAIL_PASS")) return "Gmail";
  return null;
};

const getGmailTransporter = () => {
  if (!gmailTransporter) {
    gmailTransporter = nodemailer.createTransport({
      service: "gmail",
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: 15000,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }
  return gmailTransporter;
};

const sendWithBrevo = async ({ to, subject, text, html }) => {
  const body = {
    sender: {
      email: env("EMAIL_FROM"),
      name: env("EMAIL_FROM_NAME") || "Hostel Management",
    },
    to: [{ email: to }],
    subject,
    textContent: text,
  };
  if (html) body.htmlContent = html;

  const response = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": env("BREVO_API_KEY"),
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  const details = await response.text().catch(() => "");
  if (!response.ok) {
    throw new Error(`Brevo responded ${response.status}: ${details}`);
  }
  // Brevo accepted it; the messageId lets you find it in Brevo > Transactional > Logs
  console.log("Brevo accepted email:", details);
};

const sendWithGmail = async ({ to, subject, text, html }) => {
  await getGmailTransporter().sendMail({
    from: `"${process.env.EMAIL_FROM_NAME || "Hostel Management"}" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html: html || undefined,
  });
};

export const sendEmail = async (to, subject, text, html = null) => {
  if (!to) return false;

  const provider = emailProvider();
  if (!provider) {
    console.warn("Email not configured, skipping email to", to);
    return false;
  }
  const send = provider === "Brevo" ? sendWithBrevo : sendWithGmail;

  try {
    await send({ to, subject, text, html });
    console.log(`Email sent to ${to} via ${provider}`);
    return true;
  } catch (error) {
    console.error(`Email sending error (${provider}):`, error.message);
    return false;
  }
};
