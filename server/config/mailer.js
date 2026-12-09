const nodemailer = require('nodemailer');

let cachedTransporter = null;

function isSmtpConfigured() {
  const hasHostOrService = Boolean(process.env.SMTP_HOST || process.env.SMTP_SERVICE);
  const hasUser = Boolean(process.env.SMTP_USER);
  const hasPass = Boolean(process.env.SMTP_PASS);
  return hasHostOrService && hasUser && hasPass;
}

function resetTransporter() {
  cachedTransporter = null;
}

function buildTransportOptions() {
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure =
    process.env.SMTP_SECURE !== undefined ? process.env.SMTP_SECURE === 'true' : port === 465;

  const opts = {
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  };

  if (process.env.SMTP_SERVICE) {
    opts.service = process.env.SMTP_SERVICE;
  } else {
    opts.host = process.env.SMTP_HOST;
  }

  if (process.env.SMTP_TLS_REJECT_UNAUTHORIZED === 'false') {
    opts.tls = { rejectUnauthorized: false };
  }

  return opts;
}

async function getTransporter() {
  if (isSmtpConfigured()) {
    if (!cachedTransporter) {
      cachedTransporter = nodemailer.createTransport(buildTransportOptions());
    }
    return cachedTransporter;
  }

  // Test environment fallback only (automated tests without live SMTP also test real local SMTP server)
  if (process.env.NODE_ENV === 'test') {
    return nodemailer.createTransport({ jsonTransport: true });
  }

  return null;
}

async function verifySmtpConnection() {
  if (!isSmtpConfigured()) {
    return {
      configured: false,
      connected: false,
      error: 'Missing SMTP_HOST (or SMTP_SERVICE), SMTP_USER, or SMTP_PASS in server/.env',
    };
  }
  try {
    const transporter = await getTransporter();
    await transporter.verify();
    return { configured: true, connected: true, error: null };
  } catch (err) {
    resetTransporter();
    return {
      configured: true,
      connected: false,
      error: err.message || 'SMTP connection verification failed',
    };
  }
}

module.exports = {
  getTransporter,
  isSmtpConfigured,
  verifySmtpConnection,
  resetTransporter,
};
