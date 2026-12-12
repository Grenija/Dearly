const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const DEFAULT_DASHBOARD_WIDGETS = [
  { id: 'prompt', label: "Today's Journal Prompt", enabled: true },
  { id: 'onThisDay', label: 'On This Day', enabled: true },
  { id: 'memoryJar', label: 'Memory Jar', enabled: true },
  { id: 'monthlyStats', label: 'Monthly Statistics', enabled: true },
  { id: 'recentDiary', label: 'Recent Diary Pages', enabled: true },
  { id: 'recentPhotos', label: 'Recent Polaroids', enabled: true },
  { id: 'readingProgress', label: 'Reading Progress', enabled: true },
  { id: 'watchlist', label: 'Watchlist', enabled: true },
  { id: 'milestones', label: 'Upcoming Milestones', enabled: true },
  { id: 'futureLetters', label: 'Future Letters', enabled: true },
  { id: 'bucketList', label: 'Bucket List Progress', enabled: true },
  { id: 'dailyReflection', label: "Today's Reflection & Mood", enabled: true },
];

const DEFAULT_PROFILE_SECTIONS = [
  { id: 'gallery', type: 'gallery', title: 'Memory Gallery', description: 'Polaroids & favourite visual keepsakes', enabled: true, visibility: 'public', layout: 'grid', size: 'full', order: 0, featuredIds: [] },
  { id: 'favoritePhotos', type: 'favoritePhotos', title: 'Favourite Photos & Videos', description: 'Moments I love revisiting', enabled: true, visibility: 'public', layout: 'carousel', size: 'full', order: 1, featuredIds: [] },
  { id: 'memoryJar', type: 'memoryJar', title: 'Memory Jar', description: 'Little notes & everyday smiles', enabled: true, visibility: 'followers', layout: 'grid', size: 'half', order: 2, featuredIds: [] },
  { id: 'littleThings', type: 'littleThings', title: 'Little Things I Love', description: 'Cafés, flowers, quotes & small joys', enabled: true, visibility: 'public', layout: 'grid', size: 'half', order: 3, featuredIds: [] },
  { id: 'reading', type: 'reading', title: 'Reading Tracker', description: 'Bookshelves & favourite quotes', enabled: true, visibility: 'public', layout: 'grid', size: 'half', order: 4, featuredIds: [] },
  { id: 'movies', type: 'movies', title: 'Movies & Series', description: 'Films, series & comfort rewatches', enabled: true, visibility: 'public', layout: 'grid', size: 'half', order: 5, featuredIds: [] },
  { id: 'chapters', type: 'chapters', title: 'Life Chapters', description: 'The eras that shaped my story', enabled: true, visibility: 'public', layout: 'list', size: 'full', order: 6, featuredIds: [] },
  { id: 'soundtrack', type: 'soundtrack', title: 'Soundtrack of My Life', description: 'Songs tied to my favourite memories', enabled: true, visibility: 'public', layout: 'list', size: 'half', order: 7, featuredIds: [] },
  { id: 'timelines', type: 'timelines', title: 'Memory Timelines', description: 'Chronological stories & chapters', enabled: true, visibility: 'public', layout: 'list', size: 'half', order: 8, featuredIds: [] },
  { id: 'milestones', type: 'milestones', title: 'Milestones', description: 'Special dates & celebrations', enabled: false, visibility: 'followers', layout: 'list', size: 'half', order: 9, featuredIds: [] },
  { id: 'bucketList', type: 'bucketList', title: 'Bucket List', description: 'Dreams & adventures ahead', enabled: false, visibility: 'followers', layout: 'list', size: 'half', order: 10, featuredIds: [] },
  { id: 'visionBoard', type: 'visionBoard', title: 'Vision Board', description: 'Moodboards & quiet intentions', enabled: false, visibility: 'only_me', layout: 'masonry', size: 'full', order: 11, featuredIds: [] },
  { id: 'yearbooks', type: 'yearbooks', title: 'Digital Yearbooks', description: 'Curated yearly keepsake books', enabled: false, visibility: 'followers', layout: 'grid', size: 'full', order: 12, featuredIds: [] },
  { id: 'favoriteJournal', type: 'favoriteJournal', title: 'Favourite Journal Entries', description: 'Selected diary reflections', enabled: false, visibility: 'only_me', layout: 'list', size: 'full', order: 13, featuredIds: [] },
  { id: 'letters', type: 'letters', title: 'Letters to People', description: 'Shared keepsake notes', enabled: false, visibility: 'only_me', layout: 'grid', size: 'half', order: 14, featuredIds: [] },
  { id: 'voiceNotes', type: 'voiceNotes', title: 'Voice Notes', description: 'Optional audio keepsakes', enabled: false, visibility: 'only_me', layout: 'list', size: 'half', order: 15, featuredIds: [] },
];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9_.-]{3,30}$/, 'Username must be 3-30 characters (letters, numbers, _, ., -)'],
    },
    usernameLastChangedAt: {
      type: Date,
      default: null,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
      default: null,
    },
    authProviders: {
      google: {
        id: { type: String, sparse: true, index: true },
        email: { type: String, default: '' },
        linkedAt: { type: Date, default: null },
      },
      local: {
        enabled: { type: Boolean, default: true },
        linkedAt: { type: Date, default: Date.now },
      },
    },
    bio: {
      type: String,
      default: '',
      maxlength: [300, 'Bio cannot exceed 300 characters'],
      trim: true,
    },
    birthday: {
      type: Date,
      default: null,
    },
    birthdayWish: {
      type: String,
      default: '',
      maxlength: [500, 'Birthday wish cannot exceed 500 characters'],
    },
    birthdayReflection: {
      type: String,
      default: '',
      maxlength: [1000, 'Birthday reflection cannot exceed 1000 characters'],
    },
    birthdayTheme: {
      type: String,
      enum: ['blush', 'lavender', 'ivory', 'sage'],
      default: 'blush',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    avatarPublicId: {
      type: String,
      default: '',
    },
    coverUrl: {
      type: String,
      default: '',
    },
    coverPublicId: {
      type: String,
      default: '',
    },
    location: {
      type: String,
      default: '',
      maxlength: [100, 'Location cannot exceed 100 characters'],
      trim: true,
    },
    websiteUrl: {
      type: String,
      default: '',
      maxlength: [200, 'Website URL cannot exceed 200 characters'],
      trim: true,
    },
    socialLinks: {
      instagram: { type: String, default: '', trim: true },
      pinterest: { type: String, default: '', trim: true },
      spotify: { type: String, default: '', trim: true },
      youtube: { type: String, default: '', trim: true },
    },
    birthdayVisibility: {
      type: String,
      enum: ['only_me', 'followers', 'public'],
      default: 'only_me',
    },
    accountPrivacy: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
      index: true,
    },
    hiddenProfileFields: {
      location: { type: Boolean, default: false },
      website: { type: Boolean, default: false },
      socialLinks: { type: Boolean, default: false },
      joinedAt: { type: Boolean, default: false },
      stats: { type: Boolean, default: false },
    },
    profileAccentColor: {
      type: String,
      default: '#C98FA5',
    },
    profileTheme: {
      type: String,
      default: 'inherit',
    },
    profileLayout: {
      type: String,
      enum: ['scrapbook', 'editorial', 'minimal', 'two-column'],
      default: 'scrapbook',
    },
    featuredMemory: {
      itemType: { type: String, default: '' },
      itemId: { type: mongoose.Schema.Types.ObjectId, default: null },
      caption: { type: String, default: '', maxlength: 200 },
    },
    profileSections: {
      type: [
        {
          id: { type: String, required: true },
          type: { type: String, required: true },
          title: { type: String, default: '', maxlength: 80 },
          description: { type: String, default: '', maxlength: 200 },
          enabled: { type: Boolean, default: true },
          visibility: { type: String, enum: ['only_me', 'followers', 'public'], default: 'public' },
          layout: { type: String, enum: ['grid', 'list', 'masonry', 'carousel'], default: 'grid' },
          size: { type: String, enum: ['full', 'half'], default: 'full' },
          order: { type: Number, default: 0 },
          featuredIds: [{ type: mongoose.Schema.Types.ObjectId }],
        },
      ],
      default: DEFAULT_PROFILE_SECTIONS,
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
    role: {
      type: String,
      enum: ['user', 'support_admin', 'moderator', 'admin', 'super_admin'],
      default: 'user',
      index: true,
    },
    adminPermissionsOverride: {
      type: [String],
      default: undefined,
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended', 'disabled'],
      default: 'active',
      index: true,
    },
    statusReason: {
      type: String,
      default: '',
      maxlength: 300,
    },
    statusUpdatedAt: {
      type: Date,
      default: null,
    },
    statusUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
      index: true,
    },
    lastActiveAt: {
      type: Date,
      default: null,
    },
    sessionVersion: {
      type: Number,
      default: 0,
    },
    warningCount: {
      type: Number,
      default: 0,
    },
    warnings: [
      {
        message: { type: String, required: true, maxlength: 400 },
        issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    adminDashboardTheme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light',
    },
    termsAcceptedAt: {
      type: Date,
      default: Date.now,
    },
    hasSeenOnboarding: {
      type: Boolean,
      default: false,
    },
    onboardingProgress: {
      completedSteps: { type: [String], default: [] },
      skippedSteps: { type: [String], default: [] },
      dismissedTips: { type: [String], default: [] },
      dismissedPermanent: { type: Boolean, default: false },
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationToken: {
      type: String,
      select: false,
    },
    emailVerificationCodeHash: {
      type: String,
      select: false,
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
    twoFactor: {
      enabled: { type: Boolean, default: false },
      secret: { type: String, select: false, default: '' },
    },
    journalLockPinHash: {
      type: String,
      select: false,
      default: '',
    },
    preferences: {
      emailNotifications: { type: Boolean, default: true },
      milestoneReminders: { type: Boolean, default: true },
      birthdayReminders: { type: Boolean, default: true },
      anniversaryReminders: { type: Boolean, default: true },
      letterUnlockAlerts: { type: Boolean, default: true },
      monthlyRecapAlerts: { type: Boolean, default: true },
      yearlyRecapAlerts: { type: Boolean, default: true },
      readingGoalReminders: { type: Boolean, default: true },
      habitReminders: { type: Boolean, default: true },
      defaultVisibility: { type: String, enum: ['private', 'public'], default: 'private' },
      locationSharingEnabled: { type: Boolean, default: false },
      themeMode: {
        type: String,
        enum: ['light', 'dark'],
        default: 'light',
      },
      theme: {
        type: String,
        enum: [
          'blush',
          'lavender',
          'ivory',
          'sage',
          'vintage',
          'cloud',
          'midnight-rose',
          'lavender-night',
          'midnight-cocoa',
          'forest-evening',
          'vintage-plum',
          'midnight-blue',
          'midnight',
        ],
        default: 'blush',
      },
      yearlyReadingGoal: { type: Number, default: 12, min: 1, max: 500 },
      monthlyReadingGoal: { type: Number, default: 2, min: 1, max: 100 },
      dashboardLayout: {
        type: String,
        enum: ['cozy', 'editorial', 'compact'],
        default: 'cozy',
      },
      dashboardWidgets: {
        type: [
          {
            id: { type: String, required: true },
            label: { type: String, required: true },
            enabled: { type: Boolean, default: true },
          },
        ],
        default: DEFAULT_DASHBOARD_WIDGETS,
      },
      recycleBinRetentionDays: { type: Number, default: 30, min: 1, max: 365 },
      storageLimitBytes: { type: Number, default: 500 * 1024 * 1024 },
      saveGuideHistory: { type: Boolean, default: true },
      reducedMotionGuide: { type: Boolean, default: false },
      lumi: {
        personality: {
          type: String,
          enum: ['Sweetheart', 'Playful', 'Calm', 'Curious', 'Elegant'],
          default: undefined,
        },
        randomExpressionsEnabled: { type: Boolean, default: true },
        idleAnimationsEnabled: { type: Boolean, default: true },
        reducedMotion: { type: Boolean, default: false },
        soundEnabled: { type: Boolean, default: false },
      },
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password') || !this.password) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  if (!this.password || !candidatePassword) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const obj = this.toObject();
  const hasPassword = Boolean(this.password);
  const hasJournalPin = Boolean(this.journalLockPinHash);
  delete obj.password;
  delete obj.emailVerificationToken;
  delete obj.emailVerificationCodeHash;
  delete obj.emailVerificationExpires;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  delete obj.journalLockPinHash;
  if (obj.twoFactor) {
    delete obj.twoFactor.secret;
  }
  obj.hasPassword = hasPassword;
  obj.hasJournalPin = hasJournalPin;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
module.exports.DEFAULT_DASHBOARD_WIDGETS = DEFAULT_DASHBOARD_WIDGETS;
module.exports.DEFAULT_PROFILE_SECTIONS = DEFAULT_PROFILE_SECTIONS;
