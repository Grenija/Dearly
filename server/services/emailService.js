const { getTransporter, isSmtpConfigured, resetTransporter } = require('../config/mailer');
const EmailLog = require('../models/EmailLog');
const { AppError } = require('../utils/errors');

function maskEmail(email = '') {
  const [local = '', domain = ''] = String(email || '').split('@');
  if (!domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

async function recordEmailLog({ userId = null, to = '', type = 'other', status = 'sent', errorCode = '', errorMessage = '' }) {
  try {
    const domain = String(to || '').split('@')[1] || '';
    await EmailLog.create({
      user: userId,
      recipientMasked: maskEmail(to),
      recipientDomain: domain.toLowerCase(),
      type,
      status,
      provider: isSmtpConfigured() ? 'smtp' : process.env.NODE_ENV === 'test' ? 'test-transport' : 'unconfigured',
      errorCode: String(errorCode || '').slice(0, 60),
      errorMessage: String(errorMessage || '').slice(0, 300),
    });
  } catch {
    // non-fatal audit write
  }
}

function resolveFromAddress() {
  if (process.env.EMAIL_FROM) return process.env.EMAIL_FROM;
  if (process.env.SMTP_USER) return `Dearly Team <${process.env.SMTP_USER}>`;
  return 'Dearly Sanctuary <hello@dearly.app>';
}

async function sendEmail({ to, subject, html, text, userId = null, type = 'other' }) {
  const transporter = await getTransporter();

  if (!transporter) {
    await recordEmailLog({
      userId,
      to,
      type,
      status: 'failed',
      errorCode: 'SMTP_NOT_CONFIGURED',
      errorMessage: 'Email provider is not configured on the server.',
    });
    throw new AppError(
      'Verification email could not be sent because the server email provider is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env.',
      503
    );
  }

  let info;
  try {
    info = await transporter.sendMail({
      from: resolveFromAddress(),
      to,
      subject,
      html,
      text,
    });
  } catch (err) {
    resetTransporter();
    await recordEmailLog({
      userId,
      to,
      type,
      status: 'failed',
      errorCode: err.responseCode || err.code || 'SMTP_ERROR',
      errorMessage: err.message || 'SMTP send failed',
    });
    throw new AppError(
      `Failed to send email via the mail provider (${err.responseCode || err.code || 'SMTP_ERROR'}). Please verify your email address or mail configuration and try again.`,
      502
    );
  }

  // Confirm email provider accepted recipient when using real SMTP
  if (isSmtpConfigured() && Array.isArray(info?.rejected) && info.rejected.length > 0) {
    await recordEmailLog({
      userId,
      to,
      type,
      status: 'failed',
      errorCode: 'RECIPIENT_REJECTED',
      errorMessage: 'Mail provider rejected recipient address.',
    });
    throw new AppError(
      'The mail provider rejected this recipient email address. Please verify the address and try again.',
      400
    );
  }

  if (isSmtpConfigured() && Array.isArray(info?.accepted) && info.accepted.length === 0) {
    await recordEmailLog({
      userId,
      to,
      type,
      status: 'failed',
      errorCode: 'NOT_ACCEPTED',
      errorMessage: 'Mail provider did not accept message for delivery.',
    });
    throw new AppError('The mail provider did not accept the message for delivery.', 502);
  }

  await recordEmailLog({ userId, to, type, status: 'sent' });
  return info;
}

async function sendVerificationEmail(user, token, code = null, expiresMinutes = 30) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const verifyUrl = `${clientUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const displayName = user.name || 'Friend';

  return sendEmail({
    to: user.email,
    userId: user._id || null,
    type: 'verification',
    subject: 'Verify your email – Welcome to Dearly!',
    html: `
      <div style="font-family: 'Georgia', serif; max-width: 560px; margin: 0 auto; background: #FFF9F5; padding: 36px 32px; color: #68545A; border-radius: 22px; border: 1px solid #F6DCE5;">
        <div style="text-align: center; margin-bottom: 20px;">
          <span style="font-size: 26px; font-weight: 600; color: #C98FA5; letter-spacing: 0.5px;">Dearly ♡</span>
          <p style="margin: 4px 0 0; font-size: 12px; color: #A99AA0; font-family: Arial, sans-serif;">Your life, beautifully remembered.</p>
        </div>

        <p style="font-size: 16px; line-height: 1.6;">Hello ${displayName},</p>
        <p style="font-size: 15px; line-height: 1.6;">
          Welcome to <strong>Dearly</strong>! We're happy to have you here. You received this email because this address was used to create or verify a Dearly sanctuary account.
        </p>

        ${
          code
            ? `
            <p style="font-size: 14px; margin-bottom: 10px;">Please use the verification code below to verify your email address:</p>
            <div style="margin: 16px 0; padding: 18px 24px; background: linear-gradient(135deg, #F6DCE5, #FAF4ED); border: 1px solid #E8B8C8; border-radius: 16px; text-align: center; font-family: monospace; font-size: 28px; letter-spacing: 8px; font-weight: bold; color: #68545A;">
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
          ⏳ This verification code and link will expire in <strong>${expiresMinutes} minutes</strong>.<br />
          🔒 Please do <strong>not share</strong> this verification code with anyone.
        </p>

        <p style="font-size: 12px; color: #A99AA0; margin-top: 18px;">
          If you did not request this code, you can safely ignore this email.
        </p>
        <p style="font-size: 14px; color: #C98FA5; margin-top: 20px;">
          With love,<br />
          <strong>The Dearly Team</strong>
        </p>
      </div>
    `,
    text: [
      `Hello ${displayName},`,
      '',
      "Welcome to Dearly! We're happy to have you here.",
      code ? `Your verification code: ${code}` : '',
      `Or open this verification link: ${verifyUrl}`,
      '',
      `This code will expire in ${expiresMinutes} minutes. Please do not share this code with anyone.`,
      'If you did not request this code, you can safely ignore this email.',
      '',
      'With love,',
      'The Dearly Team',
    ]
      .filter(Boolean)
      .join('\n'),
  });
}

async function sendPasswordResetEmail(user, token) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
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
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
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
};
