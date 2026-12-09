const dns = require('dns').promises;

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const BLOCKED_DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'tempmail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'example.invalid',
  'invalid.invalid',
]);

// Local seeded/test domains allowed only in automated tests unless MX check is explicitly forced
const TEST_SAFE_DOMAINS = new Set(['test.com', 'dearly.app']);

/**
 * Validates syntax, rejects disposable/invalid domains, and checks DNS MX records
 * so non-existent or non-deliverable domains are caught early.
 * Actual inbox ownership is still proven separately via email verification link/code.
 */
async function validateEmailDeliverability(rawEmail, { forceMxLookup = false } = {}) {
  const email = String(rawEmail || '').toLowerCase().trim();
  if (!email || !EMAIL_REGEX.test(email) || email.length > 254) {
    return {
      valid: false,
      reason: 'syntax',
      message: 'Please enter a valid email address.',
    };
  }

  const parts = email.split('@');
  const domain = parts[1];
  if (!domain || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return {
      valid: false,
      reason: 'syntax',
      message: 'Please enter a valid email address.',
    };
  }

  if (BLOCKED_DISPOSABLE_DOMAINS.has(domain) || domain.endsWith('.invalid') || domain.endsWith('.local')) {
    return {
      valid: false,
      reason: 'domain_blocked',
      message: 'This email address could not be verified. Please use a genuine personal email address.',
    };
  }

  if (process.env.NODE_ENV === 'test' && !forceMxLookup && TEST_SAFE_DOMAINS.has(domain)) {
    return { valid: true, email, domain, mxChecked: false };
  }

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error('DNS timeout'), { code: 'ETIMEOUT' })), 3500)
    );
    const mxRecords = await Promise.race([dns.resolveMx(domain), timeoutPromise]);
    const validMx = Array.isArray(mxRecords) && mxRecords.some((rec) => rec && rec.exchange && rec.exchange.trim() !== '');
    if (!validMx) {
      return {
        valid: false,
        reason: 'no_mx',
        message: 'This email address could not be verified. Its domain cannot receive emails.',
      };
    }
    return { valid: true, email, domain, mxChecked: true };
  } catch (err) {
    if (err.code === 'ETIMEOUT' || err.code === 'EAI_AGAIN') {
      // Transient DNS issue — fall back to verification email delivery proof rather than false-rejecting offline dev
      if (process.env.STRICT_MX_FAIL_ON_TIMEOUT === 'true') {
        return {
          valid: false,
          reason: 'dns_timeout',
          message: 'This email address could not be verified right now. Please try again.',
        };
      }
      return { valid: true, email, domain, mxChecked: false };
    }
    return {
      valid: false,
      reason: err.code || 'dns_error',
      message: 'This email address could not be verified. Please check the domain for typos.',
    };
  }
}

module.exports = {
  EMAIL_REGEX,
  validateEmailDeliverability,
};
