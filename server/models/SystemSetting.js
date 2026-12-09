const mongoose = require('mongoose');

const DEFAULT_SYSTEM_SETTINGS = {
  websiteName: 'Dearly',
  websiteTagline: 'For the moments you never want to forget.',
  logoUrl: '',
  faviconUrl: '',
  contactEmail: 'hello@dearly.app',
  supportEmail: 'support@dearly.app',
  termsUrl: '/terms',
  privacyUrl: '/privacy',
  maintenanceMode: false,
  maintenanceMessage: 'Dearly is undergoing brief scheduled care. Your memories remain safe.',
  registrationEnabled: true,
  emailVerificationRequired: true,
  announcementBanner: '',
  defaultTheme: 'blush',
  disabledThemes: [],
  aiAssistantEnabled: true,
  aiWelcomeMessage:
    "Hello! ♡ I'm Dearly Guide. I'm here to help you explore Dearly, preserve memories, and answer any questions.",
  aiMaxResponseLength: 600,
  aiRateLimitPer10Min: 40,
  aiPersonalityGuidelines:
    'Warm, encouraging, concise companion. Never invent unavailable features and never disclose secrets or private user entries.',
  aiSupportedLanguages: ['English'],
};

const systemSettingSchema = new mongoose.Schema(
  {
    settingKey: {
      type: String,
      required: true,
      unique: true,
    },
    settingValue: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    category: {
      type: String,
      enum: ['website', 'themes', 'ai', 'security', 'email'],
      default: 'website',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);

async function getSettingsMap() {
  const rows = await SystemSetting.find({}).lean();
  const merged = { ...DEFAULT_SYSTEM_SETTINGS };
  for (const row of rows) {
    merged[row.settingKey] = row.settingValue;
  }
  return merged;
}

async function setSettingsBulk(updates = {}, adminId = null, category = 'website') {
  const entries = Object.entries(updates).filter(([key]) =>
    Object.prototype.hasOwnProperty.call(DEFAULT_SYSTEM_SETTINGS, key)
  );
  for (const [settingKey, settingValue] of entries) {
    await SystemSetting.findOneAndUpdate(
      { settingKey },
      {
        $set: {
          settingValue,
          category,
          updatedBy: adminId,
          updatedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );
  }
  return getSettingsMap();
}

module.exports = SystemSetting;
module.exports.DEFAULT_SYSTEM_SETTINGS = DEFAULT_SYSTEM_SETTINGS;
module.exports.getSettingsMap = getSettingsMap;
module.exports.setSettingsBulk = setSettingsBulk;
