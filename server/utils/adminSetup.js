const User = require('../models/User');
const { ensureDefaultRoles } = require('../models/AdminPermission');
const AdminAuditLog = require('../models/AdminAuditLog');
const { AppError } = require('./errors');

function isStrongAdminPassword(password = '') {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password)
  );
}

/**
 * Safely provisions the very first Super Admin ONLY if none exists yet.
 * Prevents reuse once a Super Admin exists in MongoDB.
 */
async function bootstrapFirstSuperAdmin({ name, username, email, password }) {
  await ensureDefaultRoles();

  const existingSuperAdmin = await User.exists({ role: 'super_admin' });
  if (existingSuperAdmin) {
    throw new AppError(
      'Initial Super Admin setup has already been completed and cannot be reused.',
      409
    );
  }

  const cleanEmail = String(email || '').toLowerCase().trim();
  const cleanUsername = String(username || '').toLowerCase().trim();
  const cleanName = String(name || 'Dearly Super Admin').trim();

  if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
    throw new AppError('Valid ADMIN_EMAIL is required for Super Admin setup.', 400);
  }
  if (!cleanUsername || !/^[a-z0-9_.-]{3,30}$/.test(cleanUsername)) {
    throw new AppError('Valid ADMIN_USERNAME (3-30 chars) is required for Super Admin setup.', 400);
  }
  if (!isStrongAdminPassword(password)) {
    throw new AppError(
      'ADMIN_PASSWORD must be at least 8 characters and include uppercase, lowercase, and a number.',
      400
    );
  }

  const conflict = await User.findOne({
    $or: [{ email: cleanEmail }, { username: cleanUsername }],
  });
  if (conflict) {
    throw new AppError('An account with that email or username already exists.', 409);
  }

  const admin = await User.create({
    name: cleanName,
    username: cleanUsername,
    email: cleanEmail,
    password,
    role: 'super_admin',
    accountStatus: 'active',
    isEmailVerified: true,
    hasSeenOnboarding: true,
    authProviders: {
      local: { enabled: true, linkedAt: new Date() },
    },
  });

  await AdminAuditLog.create({
    adminId: admin._id,
    adminUsername: admin.username,
    adminRole: 'super_admin',
    action: 'FIRST_SUPER_ADMIN_INITIALIZED',
    resourceType: 'admin',
    resourceId: String(admin._id),
    reason: 'Initial Super Admin created via protected backend setup.',
    outcome: 'success',
    timestamp: new Date(),
  });

  return admin;
}

module.exports = {
  isStrongAdminPassword,
  bootstrapFirstSuperAdmin,
};
