const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');

const { noSqlSanitizer } = require('./middleware/sanitize');
const { protectUploads } = require('./middleware/mediaAuth');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const journalRoutes = require('./routes/journalRoutes');
const memoryRoutes = require('./routes/memoryRoutes');
const bookRoutes = require('./routes/bookRoutes');
const mediaRoutes = require('./routes/mediaRoutes');
const milestoneRoutes = require('./routes/milestoneRoutes');
const futureLetterRoutes = require('./routes/futureLetterRoutes');
const timelineRoutes = require('./routes/timelineRoutes');
const recapRoutes = require('./routes/recapRoutes');
const yearbookRoutes = require('./routes/yearbookRoutes');
const voiceNoteRoutes = require('./routes/voiceNoteRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const memoryJarRoutes = require('./routes/memoryJarRoutes');
const lifeChapterRoutes = require('./routes/lifeChapterRoutes');
const wrappedRoutes = require('./routes/wrappedRoutes');
const visionBoardRoutes = require('./routes/visionBoardRoutes');
const habitRoutes = require('./routes/habitRoutes');
const bucketListRoutes = require('./routes/bucketListRoutes');
const personalCollectionRoutes = require('./routes/personalCollectionRoutes');
const soundtrackRoutes = require('./routes/soundtrackRoutes');
const recipientLetterRoutes = require('./routes/recipientLetterRoutes');
const exploreRoutes = require('./routes/exploreRoutes');
const storageRoutes = require('./routes/storageRoutes');
const themeRoutes = require('./routes/themeRoutes');
const profileRoutes = require('./routes/profileRoutes');
const socialRoutes = require('./routes/socialRoutes');
const inboxRoutes = require('./routes/inboxRoutes');
const privacyRoutes = require('./routes/privacyRoutes');
const assistantRoutes = require('./routes/assistantRoutes');
const adminRoutes = require('./routes/adminRoutes');
const Announcement = require('./models/Announcement');
const { getSettingsMap } = require('./models/SystemSetting');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = [process.env.CLIENT_URL, process.env.FRONTEND_URL]
  .filter(Boolean)
  .flatMap((val) => String(val).split(','))
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (allowedOrigins.length === 0) {
  allowedOrigins.push('http://localhost:5173');
}

app.use(
  cors({
    origin: (origin, cb) => {
      const normalizedOrigin = origin ? String(origin).replace(/\/+$/, '') : '';
      if (!origin || allowedOrigins.includes(normalizedOrigin)) {
        return cb(null, true);
      }
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser(process.env.COOKIE_SECRET || 'dearly_cookie_secret'));
app.use(noSqlSanitizer);

if (process.env.NODE_ENV !== 'test') {
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please slow down a little.' },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many authentication attempts. Please try again later.' },
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth/email/start', authLimiter);
  app.use('/api/auth/verify-email', authLimiter);
  app.use('/api/auth/resend-verification', authLimiter);
  app.use('/api/auth/forgot-password', authLimiter);
  app.use('/api/auth/google', authLimiter);

  const aiChatLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Dearly Guide is resting for a moment — please wait a minute before sending more questions.' },
  });
  app.use('/api/assistant/chat', aiChatLimiter);
  app.use('/api/ai/chat', aiChatLimiter);
}

app.use('/uploads', protectUploads, express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'Dearly API',
    tagline: 'For the moments you never want to forget.',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/public/site-config', async (req, res, next) => {
  try {
    const now = new Date();
    const [settings, activeAnnouncements] = await Promise.all([
      getSettingsMap(),
      Announcement.find({
        status: 'active',
        showBanner: true,
        startDate: { $lte: now },
        $or: [{ expiryDate: null }, { expiryDate: { $gte: now } }],
      })
        .sort({ createdAt: -1 })
        .limit(3)
        .select('title message category startDate expiryDate')
        .lean(),
    ]);
    res.json({
      success: true,
      config: {
        websiteName: settings.websiteName,
        websiteTagline: settings.websiteTagline,
        maintenanceMode: Boolean(settings.maintenanceMode),
        maintenanceMessage: settings.maintenanceMessage,
        registrationEnabled: settings.registrationEnabled !== false,
        announcementBanner: settings.announcementBanner || '',
        defaultTheme: settings.defaultTheme || 'blush',
        disabledThemes: Array.isArray(settings.disabledThemes) ? settings.disabledThemes : [],
        aiAssistantEnabled: settings.aiAssistantEnabled !== false,
      },
      announcements: activeAnnouncements,
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/memories', memoryRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/milestones', milestoneRoutes);
app.use('/api/future-letters', futureLetterRoutes);
app.use('/api/timelines', timelineRoutes);
app.use('/api/recaps', recapRoutes);
app.use('/api/yearbooks', yearbookRoutes);
app.use('/api/voice-notes', voiceNoteRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/memory-jar', memoryJarRoutes);
app.use('/api/chapters', lifeChapterRoutes);
app.use('/api/wrapped', wrappedRoutes);
app.use('/api/vision-boards', visionBoardRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/bucket-list', bucketListRoutes);
app.use('/api/favorites', personalCollectionRoutes);
app.use('/api/soundtrack', soundtrackRoutes);
app.use('/api/letters', recipientLetterRoutes);
app.use('/api/storage', storageRoutes);
app.use('/api/themes', themeRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/inbox', inboxRoutes);
app.use('/api/privacy', privacyRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/ai', assistantRoutes);
app.use('/api', exploreRoutes);
app.use('/api', dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
