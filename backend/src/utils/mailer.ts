import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

export interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const testOutbox: MailPayload[] = [];
let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth:
        env.SMTP_USER && env.SMTP_PASS ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return cachedTransporter;
}

export function getTestOutbox() {
  return testOutbox;
}

export function clearTestOutbox() {
  testOutbox.length = 0;
}

/**
 * Sends an email via SMTP when configured, captures in memory during tests,
 * or logs to the server console in local development.
 */
export async function sendMail(payload: MailPayload): Promise<void> {
  if (env.NODE_ENV === 'test') {
    testOutbox.push(payload);
    return;
  }

  const transporter = getTransporter();
  if (transporter) {
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    });
    return;
  }

  console.info(`\n[Dev Mailer] To: ${payload.to}\nSubject: ${payload.subject}\n${payload.text}\n`);
}

export async function sendVerificationEmail(to: string, name: string, verifyUrl: string) {
  await sendMail({
    to,
    subject: 'Verify your CollabSpace email',
    text: `Hi ${name},\n\nPlease verify your CollabSpace email address by opening the link below:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Hi ${name},</p><p>Please verify your CollabSpace email address by clicking the link below:</p><p><a href="${verifyUrl}">Verify email address</a></p><p>This link expires in 24 hours.</p>`,
  });
}

export async function sendPasswordResetEmail(to: string, name: string, resetUrl: string) {
  await sendMail({
    to,
    subject: 'Reset your CollabSpace password',
    text: `Hi ${name},\n\nWe received a request to reset your CollabSpace password. Open the link below to set a new password:\n${resetUrl}\n\nThis link expires in 30 minutes and can be used once. If you didn't request this, you can ignore this email.`,
    html: `<p>Hi ${name},</p><p>We received a request to reset your CollabSpace password. Click the link below to set a new password:</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in 30 minutes and can be used once. If you didn't request this, you can safely ignore this email.</p>`,
  });
}
