import nodemailer from "nodemailer";

let transporter;

export async function sendOtp(to, code, purpose) {
  if (!process.env.SMTP_USER || !process.env.SMTP_APP_PASSWORD) {
    throw new Error("Gmail SMTP environment variables are not configured.");
  }
  transporter ??= nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    disableFileAccess: true,
    disableUrlAccess: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_APP_PASSWORD.replace(/\s+/g, "") },
  });
  const purposeText = {
    signup: "verify your email address",
    login: "sign in",
    reset_password: "reset your password",
  }[purpose] ?? "verify your account";
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: "Your Mulanacious Budget verification code",
    text: `Use ${code} to ${purposeText}. This code expires in 10 minutes. If you did not request it, you can ignore this message.`,
  });
}

export async function sendInvite(to, inviteUrl, role) {
  if (!process.env.SMTP_USER || !process.env.SMTP_APP_PASSWORD) {
    throw new Error("Gmail SMTP environment variables are not configured.");
  }
  transporter ??= nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    disableFileAccess: true,
    disableUrlAccess: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_APP_PASSWORD.replace(/\s+/g, "") },
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: "You're invited to Mulanacious Budget",
    text: `You have been invited to join a household as a ${role}. Sign in or create an account with this email, then accept the invitation: ${inviteUrl}\n\nThe invitation expires in 7 days and can only be used once.`,
  });
}
