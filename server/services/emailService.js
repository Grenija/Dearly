const { getTransporter, isSmtpConfigured, resetTransporter } = require('../config/mailer');
const EmailLog = require('../models/EmailLog');
const { AppError } = require('../utils/errors');

function maskEmail(email = '') {
  const [local = '', domain = ''] = String(email || '').split('@');
  if (!domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function resolveEmailProvider() {
  const explicit = String(process.env.EMAIL_PROVIDER || '').toLowerCase().trim();
  if (explicit === 'resend' && process.env.RESEND_API_KEY) return 'resend';
  if (explicit === 'brevo' && process.env.BREVO_API_KEY) return 'brevo';
  if (explicit === 'sendgrid' && process.env.SENDGRID_API_KEY) return 'sendgrid';
  if (explicit === 'smtp' && isSmtpConfigured()) return 'smtp';

  if (process.env.RESEND_API_KEY) return 'resend';
  if (process.env.BREVO_API_KEY) return 'brevo';
  if (process.env.SENDGRID_API_KEY) return 'sendgrid';
  if (isSmtpConfigured()) return 'smtp';
  if (process.env.NODE_ENV === 'test') return 'test-transport';
  return null;
}

function parseFromParts(fromRaw) {
  const match = String(fromRaw || '').match(/^(.*?)<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim().replace(/^"|"$/g, '') || 'The Dearly Team', email: match[2].trim() };
  }
  return { name: 'The Dearly Team', email: String(fromRaw || 'hello@dearly.app').trim() };
}

function resolveFromAddress() {
  if (process.env.EMAIL_FROM) return process.env.EMAIL_FROM;
  if (process.env.SMTP_USER) return `The Dearly Team <${process.env.SMTP_USER}>`;
  return 'The Dearly Team <hello@dearly.app>';
}

async function recordEmailLog({
  userId = null,
  to = '',
  type = 'other',
  status = 'sent',
  provider = 'unconfigured',
  errorCode = '',
  errorMessage = '',
}) {
  try {
    const domain = String(to || '').split('@')[1] || '';
    await EmailLog.create({
      user: userId,
      recipientMasked: maskEmail(to),
      recipientDomain: domain.toLowerCase(),
      type,
      status,
      provider,
      errorCode: String(errorCode || '').slice(0, 60),
      errorMessage: String(errorMessage || '').slice(0, 300),
    });
  } catch {
    // non-fatal audit log write
  }
}

async function sendViaResend({ from, to, subject, html, text }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload?.id) {
    const err = new Error(payload?.message || `Resend returned status ${res.status}`);
    err.code = `RESEND_${res.status}`;
    throw err;
  }
  return payload;
}

async function sendViaBrevo({ from, to, subject, html, text }) {
  const sender = parseFromParts(from);
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': process.env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(payload?.message || `Brevo returned status ${res.status}`);
    err.code = `BREVO_${res.status}`;
    throw err;
  }
  return payload;
}

async function sendViaSendGrid({ from, to, subject, html, text }) {
  const sender = parseFromParts(from);
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: sender,
      subject,
      content: [
        { type: 'text/plain', value: text || '' },
        { type: 'text/html', value: html || '' },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(errText || `SendGrid returned status ${res.status}`);
    err.code = `SENDGRID_${res.status}`;
    throw err;
  }
  return { accepted: [to] };
}

async function sendEmail({ to, subject, html, text, userId = null, type = 'other' }) {
  const provider = resolveEmailProvider();
  const from = resolveFromAddress();

  if (!provider) {
    await recordEmailLog({
      userId,
      to,
      type,
      status: 'failed',
      provider: 'unconfigured',
      errorCode: 'EMAIL_PROVIDER_NOT_CONFIGURED',
      errorMessage: 'No transactional email provider or SMTP credentials configured.',
    });
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Dearly Email] Unable to send email: no email provider credentials configured.');
    }
    throw new AppError('Unable to send the verification email right now. Please try again later.', 503);
  }

  try {
    if (provider === 'resend') {
      const info = await sendViaResend({ from, to, subject, html, text });
      await recordEmailLog({ userId, to, type, status: 'sent', provider: 'resend' });
      return info;
    }

    if (provider === 'brevo') {
      const info = await sendViaBrevo({ from, to, subject, html, text });
      await recordEmailLog({ userId, to, type, status: 'sent', provider: 'brevo' });
      return info;
    }

    if (provider === 'sendgrid') {
      const info = await sendViaSendGrid({ from, to, subject, html, text });
      await recordEmailLog({ userId, to, type, status: 'sent', provider: 'sendgrid' });
      return info;
    }

    const transporter = await getTransporter();
    if (!transporter) {
      throw Object.assign(new Error('SMTP transport unavailable'), { code: 'SMTP_UNAVAILABLE' });
    }

    const info = await transporter.sendMail({ from, to, subject, html, text });

    if (isSmtpConfigured() && Array.isArray(info?.rejected) && info.rejected.length > 0) {
      await recordEmailLog({
        userId,
        to,
        type,
        status: 'failed',
        provider: 'smtp',
        errorCode: 'RECIPIENT_REJECTED',
        errorMessage: 'Mail provider rejected recipient address.',
      });
      throw new AppError('Please enter a valid email address.', 400);
    }

    if (isSmtpConfigured() && Array.isArray(info?.accepted) && info.accepted.length === 0) {
      await recordEmailLog({
        userId,
        to,
        type,
        status: 'failed',
        provider: 'smtp',
        errorCode: 'NOT_ACCEPTED',
        errorMessage: 'Mail provider did not accept message for delivery.',
      });
      throw new AppError('Unable to send the verification email right now. Please try again.', 502);
    }

    await recordEmailLog({ userId, to, type, status: 'sent', provider });
    return info;
  } catch (err) {
    if (err instanceof AppError) throw err;

    if (provider === 'smtp') resetTransporter();
    await recordEmailLog({
      userId,
      to,
      type,
      status: 'failed',
      provider,
      errorCode: err.responseCode || err.code || 'EMAIL_DELIVERY_ERROR',
      errorMessage: err.message || 'Email send failed',
    });

    if (process.env.NODE_ENV !== 'test') {
      console.error(`[Dearly Email Error] provider=${provider} code=${err.code || err.responseCode || 'ERR'}:`, err.message);
    }

    throw new AppError('Unable to send the verification email right now. Please try again.', 502);
  }
}

async function sendVerificationEmail(user, token, code = null, expiresMinutes = 10) {
  const clientUrl = (process.env.CLIENT_URL || process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  const verifyUrl = `${clientUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const displayName = user.name || 'Friend';

  return sendEmail({
    to: user.email,
    userId: user._id || null,
    type: 'verification',
    subject: 'Verify Your Email – Welcome to Dearly ♡',
    html: `
      <div style="font-family: 'Georgia', serif; max-width: 560px; margin: 0 auto; background: #FFF9F5; padding: 36px 32px; color: #68545A; border-radius: 22px; border: 1px solid #F6DCE5;">
        <div style="text-align: center; margin-bottom: 22px;">
          <span style="font-size: 28px; font-weight: 600; color: #C98FA5; letter-spacing: 0.5px;">Dearly ♡</span>
          <p style="margin: 4px 0 0; font-size: 12px; color: #A99AA0; font-family: Arial, sans-serif;">Your life, beautifully remembered.</p>
        </div>

        <p style="font-size: 16px; line-height: 1.6;">Hello${displayName !== 'Friend' ? ` ${displayName}` : ''}!</p>
        <p style="font-size: 15px; line-height: 1.6;">
          Thank you for joining <strong>Dearly</strong>.
        </p>
        <p style="font-size: 15px; line-height: 1.6;">
          We're so happy to have you here. To complete your email verification, please enter the verification code below.
        </p>

        ${
          code
            ? `
            <div style="margin: 20px 0; padding: 20px 24px; background: linear-gradient(135deg, #F6DCE5, #FAF4ED); border: 1px solid #E8B8C8; border-radius: 16px; text-align: center; font-family: monospace; font-size: 30px; letter-spacing: 8px; font-weight: bold; color: #68545A;">
              ${code}
            </div>
          `
            : ''
        }

        <p style="margin: 22px 0; text-align: center;">
          <a href="${verifyUrl}" style="display: inline-block; background: #C98FA5; color: #FFF9F5; padding: 12px 28px; border-radius: 999px; text-decoration: none; font-family: Arial, sans-serif; font-size: 14px; font-weight: bold;">
            Verify My Email
          </a>
        </p>

        <p style="font-size: 13px; color: #68545A; line-height: 1.5; background: #FAF4ED; padding: 12px 16px; border-radius: 12px;">
          This code will expire in <strong>${expiresMinutes} minutes</strong>.<br />
          Please do not share this code with anyone.
        </p>

        <p style="font-size: 12px; color: #A99AA0; margin-top: 18px;">
          If you didn't request this verification, you can safely ignore this email.
        </p>
        <p style="font-size: 14px; color: #C98FA5; margin-top: 20px;">
          With love,<br />
          <strong>The Dearly Team</strong>
        </p>
      </div>
    `,
    text: [
      'Hello!',
      '',
      'Thank you for joining Dearly.',
      "We're so happy to have you here. To complete your email verification, please enter the verification code below.",
      '',
      code ? `${code}` : '',
      `Or verify via link: ${verifyUrl}`,
      '',
      `This code will expire in ${expiresMinutes} minutes.`,
      "If you didn't request this verification, you can safely ignore this email.",
      '',
      'With love,',
      'The Dearly Team',
    ]
      .filter((line) => line !== null && line !== undefined)
      .join('\n'),
  });
}

async function sendPasswordResetEmail(user, token) {
  const clientUrl = (process.env.CLIENT_URL || process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  const resetUrl = `${clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to: user.email,
    userId: user._id || null,
    type: 'password_reset',
    subject: 'Dearly — Reset your password ♡',
    html: `
      <div style="font-family: Georgia, serif; background: #FFF9F5; padding: 32px; color: #68545A; border-radius: 18px; border: 1px solid #F6DCE5;">
        <h2 style="color: #C98FA5;">Hello ${user.name},</h2>
        <p>We received a request to reset your Dearly sanctuary password. This link expires in 1 hour.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #C98FA5; color: #FFF9F5; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 13px; color: #A99AA0;">If you did not request this, you can safely ignore this message.</p>
      </div>
    `,
    text: `Reset your Dearly password here: ${resetUrl}`,
  });
}

async function sendFutureLetterUnlockEmail(user, letter) {
  const clientUrl = (process.env.CLIENT_URL || process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  return sendEmail({
    to: user.email,
    userId: user._id || null,
    type: 'unlock_alert',
    subject: `Your Dearly time capsule "${letter.title}" is ready to open ♡`,
    html: `
      <div style="font-family: Georgia, serif; background: #FFF9F5; padding: 32px; color: #68545A; border-radius: 18px; border: 1px solid #E9E1F5;">
        <h2 style="color: #C98FA5;">A letter from your past self has arrived, ${user.name} ✨</h2>
        <p>Your scheduled time capsule <strong>"${letter.title}"</strong> has unlocked today.</p>
        <p style="margin: 24px 0;">
          <a href="${clientUrl}/app/time-capsule" style="background: #E8B8C8; color: #FFF9F5; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold;">
            Open Time Capsule
          </a>
        </p>
      </div>
    `,
    text: `Your Dearly time capsule "${letter.title}" has unlocked! Visit ${clientUrl}/app/time-capsule`,
  });
}

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendFutureLetterUnlockEmail,
  resolveEmailProvider,
};
