import nodemailer from "nodemailer";

const transporter =
  nodemailer.createTransport({
    service: "gmail",

    // Fail fast instead of hanging for minutes if SMTP is unreachable
    // (for example, Render's free plan blocks outbound SMTP ports).
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,

    auth: {
      user:
        process.env.EMAIL_USER,

      pass:
        process.env.EMAIL_PASS,
    },
  });

export const sendEmail =
  async (
    to,
    subject,
    text,
    html = null
  ) => {
    // Email is optional: skip quietly if it is not configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.warn("Email not configured, skipping email to", to);
      return;
    }

    try {
      await transporter.sendMail({
        from: `"Hostel Management" <${process.env.EMAIL_USER}>`,

        to,

        subject,

        text,

        html: html || text,
      });

      console.log(
        `Email sent to ${to}`
      );
    } catch (error) {
      console.error(
        "Email sending error:",
        error.message
      );

      throw error;
    }
  };