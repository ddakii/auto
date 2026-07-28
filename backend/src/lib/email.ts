import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) {
    return transporter;
  }

  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  if (!user || !pass) {
    transporter = null;
    return transporter;
  }

  const host = process.env.SMTP_HOST?.trim() || (user.endsWith('@gmail.com') ? 'smtp.gmail.com' : null);
  if (!host) {
    console.warn('[Email] SMTP_HOST is not set and could not be auto-detected from SMTP_USER.');
    transporter = null;
    return transporter;
  }

  const port = Number(process.env.SMTP_PORT) || 587;

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return transporter;
}

export function isEmailConfigured(): boolean {
  return getTransporter() !== null;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const from = process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER || 'noreply@autorepair.com';
  const mailer = getTransporter();

  if (!mailer) {
    console.log(`[Email] SMTP not configured — would send to: ${to}`);
    console.log(`[Email] Subject: ${subject}`);
    console.log('[Email] Add SMTP_USER and SMTP_PASS to backend/.env to send real emails via Gmail.');
    return false;
  }

  try {
    await mailer.sendMail({ from, to, subject, html });
    console.log(`[Email] Sent "${subject}" to ${to}`);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Email] Failed to send to ${to}: ${message}`);
    return false;
  }
}

function emailLayout(title: string, body: string): string {
  return `
    <!DOCTYPE html>
    <html>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827; max-width: 600px; margin: 0 auto; padding: 24px;">
        <div style="border-bottom: 3px solid #dc2626; padding-bottom: 12px; margin-bottom: 24px;">
          <h1 style="margin: 0; color: #dc2626; font-size: 22px;">AutoRepair Pro</h1>
        </div>
        <h2 style="margin-top: 0;">${title}</h2>
        ${body}
        <p style="margin-top: 32px; color: #6b7280; font-size: 14px;">
          AutoRepair Pro · 123 Auto Drive, Springfield, CA 90210<br />
          (555) 123-4567 · info@autorepair.com
        </p>
      </body>
    </html>
  `;
}

export function bookingConfirmationEmail(name: string, date: string, time: string, service: string): string {
  return emailLayout(
    'We Received Your Booking Request',
    `
      <p>Hi ${name},</p>
      <p>Thank you for booking with AutoRepair Pro. We have received your appointment request:</p>
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
        <tr><td style="padding: 8px 0;"><strong>Service</strong></td><td>${service}</td></tr>
        <tr><td style="padding: 8px 0;"><strong>Preferred Date</strong></td><td>${date}</td></tr>
        <tr><td style="padding: 8px 0;"><strong>Preferred Time</strong></td><td>${time}</td></tr>
      </table>
      <p><strong>What happens next?</strong></p>
      <p>Our team will review your booking request. Once it is approved, we will send you a confirmation email with the final appointment details.</p>
      <p>If we need to change the date or time, we will contact you first.</p>
      <p>Thank you for choosing AutoRepair Pro!</p>
    `
  );
}

export function bookingApprovedEmail(name: string, date: string, time: string, service: string): string {
  return emailLayout(
    'Your Appointment is Confirmed',
    `
      <p>Hi ${name},</p>
      <p>Good news — your appointment has been reviewed and confirmed:</p>
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
        <tr><td style="padding: 8px 0;"><strong>Service</strong></td><td>${service}</td></tr>
        <tr><td style="padding: 8px 0;"><strong>Date</strong></td><td>${date}</td></tr>
        <tr><td style="padding: 8px 0;"><strong>Time</strong></td><td>${time}</td></tr>
      </table>
      <p>We look forward to seeing you. Please arrive a few minutes early.</p>
      <p>If you need to reschedule, call us at (555) 123-4567.</p>
    `
  );
}

export function quoteSubmittedEmail(
  name: string,
  service: string,
  vehicle: string,
  email: string
): string {
  return emailLayout(
    'Quote Request Received',
    `
      <p>Hi ${name},</p>
      <p>We've received your quote request and our team will review it shortly.</p>
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
        <tr><td style="padding: 8px 0;"><strong>Service</strong></td><td>${service}</td></tr>
        <tr><td style="padding: 8px 0;"><strong>Vehicle</strong></td><td>${vehicle}</td></tr>
        <tr><td style="padding: 8px 0;"><strong>Contact email</strong></td><td>${email}</td></tr>
      </table>
      <p>You'll receive another email once your quote is ready, usually within 24 hours.</p>
    `
  );
}

export function newBookingNotification(name: string, service: string, date: string, email: string): string {
  return emailLayout(
    'New Appointment Booking',
    `
      <p><strong>Customer:</strong> ${name}</p>
      <p><strong>Email:</strong> ${email}</p>
      <p><strong>Service:</strong> ${service}</p>
      <p><strong>Date:</strong> ${date}</p>
    `
  );
}

export function newQuoteNotification(
  name: string,
  email: string,
  phone: string,
  service: string,
  vehicle: string
): string {
  return emailLayout(
    'New Quote Request',
    `
      <p><strong>Customer:</strong> ${name}</p>
      <p><strong>Email:</strong> ${email}</p>
      <p><strong>Phone:</strong> ${phone}</p>
      <p><strong>Service:</strong> ${service}</p>
      <p><strong>Vehicle:</strong> ${vehicle}</p>
    `
  );
}

export function repairCompletedEmail(name: string, orderNumber: string): string {
  return emailLayout(
    'Repair Completed',
    `
      <p>Hi ${name},</p>
      <p>Your repair order <strong>${orderNumber}</strong> is complete and ready for pickup!</p>
      <p>Thank you for your business!</p>
    `
  );
}

export function quoteReadyEmail(name: string, price: number): string {
  return emailLayout(
    'Your Quote is Ready',
    `
      <p>Hi ${name},</p>
      <p>We've prepared your quote. Estimated price: <strong>$${price.toFixed(2)}</strong></p>
      <p>Contact us to proceed with the repair or ask any questions.</p>
    `
  );
}
