const mongoose = require('mongoose');

const ALL_PERMISSIONS = [
  'dashboard:view',
  'analytics:view',
  'analytics:export',
  'users:view',
  'users:edit',
  'users:verify',
  'users:suspend',
  'users:reset_session',
  'users:warn',
  'admins:manage',
  'roles:manage',
  'reports:view',
  'reports:resolve',
  'reports:escalate',
  'content:moderate',
  'community:manage',
  'announcements:manage',
  'notifications:manage',
  'faqs:manage',
  'ai:view',
  'ai:manage',
  'website:settings',
  'themes:manage',
  'emails:view',
  'emails:trigger',
  'storage:view',
  'backups:create',
  'backups:restore',
  'health:view',
  'audit:view',
  'security:view',
];

const ROLE_DEFAULT_PERMISSIONS = {
  super_admin: {
    label: 'Super Admin',
    description: 'Highest platform authority: manages all admins, roles, settings, backups, AI, and security.',
    permissions: ['*'],
  },
  admin: {
    label: 'Admin',
    description: 'Manages users, public content moderation, reports, announcements, FAQs, and analytics.',
    permissions: [
      'dashboard:view',
      'analytics:view',
      'analytics:export',
      'users:view',
      'users:edit',
      'users:verify',
      'users:suspend',
      'users:reset_session',
      'users:warn',
      'reports:view',
      'reports:resolve',
      'reports:escalate',
      'content:moderate',
      'community:manage',
      'announcements:manage',
      'notifications:manage',
      'faqs:manage',
      'ai:view',
      'emails:view',
      'emails:trigger',
      'storage:view',
      'health:view',
      'audit:view',
    ],
  },
  moderator: {
    label: 'Moderator',
    description: 'Reviews reported accounts & public content, hides/removes violating public items, issues warnings.',
    permissions: [
      'dashboard:view',
      'reports:view',
      'reports:resolve',
      'reports:escalate',
      'content:moderate',
      'community:manage',
      'users:view',
      'users:warn',
    ],
  },
  support_admin: {
    label: 'Support Admin',
    description: 'Views basic account details, assists with verification & login troubleshooting, resets sessions.',
    permissions: [
      'dashboard:view',
      'users:view',
      'users:verify',
      'users:reset_session',
      'reports:view',
      'emails:view',
      'emails:trigger',
      'faqs:manage',
      'ai:view',
    ],
  },
};

const adminPermissionSchema = new mongoose.Schema(
  {
    roleName: {
      type: String,
      enum: ['super_admin', 'admin', 'moderator', 'support_admin'],
      required: true,
      unique: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    permissions: {
      type: [String],
      default: [],
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

const AdminPermission = mongoose.model('AdminPermission', adminPermissionSchema);

async function ensureDefaultRoles() {
  for (const [roleName, def] of Object.entries(ROLE_DEFAULT_PERMISSIONS)) {
    const exists = await AdminPermission.exists({ roleName });
    if (!exists) {
      await AdminPermission.create({
        roleName,
        label: def.label,
        description: def.description,
        permissions: def.permissions,
      });
    }
  }
}

module.exports = AdminPermission;
module.exports.ALL_PERMISSIONS = ALL_PERMISSIONS;
module.exports.ROLE_DEFAULT_PERMISSIONS = ROLE_DEFAULT_PERMISSIONS;
module.exports.ensureDefaultRoles = ensureDefaultRoles;
