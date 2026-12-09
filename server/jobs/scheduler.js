const cron = require('node-cron');
const FutureLetter = require('../models/FutureLetter');
const Milestone = require('../models/Milestone');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Habit = require('../models/Habit');
const ScheduledJob = require('../models/ScheduledJob');
const MemoryCapsule = require('../models/MemoryCapsule');
const RecipientLetter = require('../models/RecipientLetter');
const { isBlockedBetween } = require('../utils/privacy');
const { sendFutureLetterUnlockEmail } = require('../services/emailService');

async function createUniqueNotification({ owner, type, title, message, link, dedupeKey, metadata = {} }) {
  if (dedupeKey) {
    const exists = await Notification.exists({ owner, 'metadata.dedupeKey': dedupeKey });
    if (exists) return null;
  }
  return Notification.create({
    owner,
    type,
    title,
    message,
    link,
    metadata: { ...metadata, dedupeKey },
  });
}

async function recordJobRun(jobName, fn) {
  await ScheduledJob.findOneAndUpdate(
    { jobName },
    { $set: { status: 'running', lastRunAt: new Date(), errorMessage: '' } },
    { upsert: true }
  );
  try {
    const count = await fn();
    await ScheduledJob.findOneAndUpdate(
      { jobName },
      {
        $set: {
          status: 'completed',
          processedCount: Number(count) || 0,
          nextRunAt: new Date(Date.now() + 5 * 60 * 1000),
        },
      }
    );
    return count;
  } catch (err) {
    await ScheduledJob.findOneAndUpdate(
      { jobName },
      { $set: { status: 'failed', errorMessage: err.message } }
    );
    throw err;
  }
}

/**
 * Unlock any date-based FutureLetters whose unlockDate <= now and create notifications + emails.
 */
async function processFutureLetterUnlocks(now = new Date()) {
  const dueLetters = await FutureLetter.find({
    unlockMode: { $ne: 'manual' },
    unlockDate: { $ne: null, $lte: now },
    deletedAt: null,
    notifiedAt: null,
  });

  for (const letter of dueLetters) {
    letter.isUnlocked = true;
    letter.notifiedAt = now;
    await letter.save();

    const user = await User.findById(letter.owner);
    if (!user) continue;

    await createUniqueNotification({
      owner: user._id,
      type: 'future_letter',
      title: 'A Time Capsule Has Unlocked ♡',
      message: `Your letter "${letter.title}" is now open and ready to read.`,
      link: '/app/time-capsule',
      dedupeKey: `future_letter:${letter._id}`,
      metadata: { letterId: letter._id },
    });

    if (user.preferences?.letterUnlockAlerts !== false && user.preferences?.emailNotifications !== false) {
      await sendFutureLetterUnlockEmail(user, letter).catch(() => null);
    }
  }

  return dueLetters.length;
}

/**
 * Check upcoming milestones, birthdays & anniversaries within the next 24 hours.
 */
async function processMilestoneReminders(now = new Date()) {
  const currentYear = now.getFullYear();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const milestones = await Milestone.find({
    deletedAt: null,
    reminderEnabled: true,
    isCompleted: false,
    $or: [{ reminderSentForYear: null }, { reminderSentForYear: { $ne: currentYear } }],
  });

  let createdCount = 0;

  for (const ms of milestones) {
    const eventDate = new Date(ms.eventDate);
    const targetDate = ms.isRecurring
      ? new Date(currentYear, eventDate.getMonth(), eventDate.getDate())
      : eventDate;

    if (targetDate >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) && targetDate <= in24Hours) {
      const user = await User.findById(ms.owner);
      if (user && user.preferences?.milestoneReminders !== false) {
        await createUniqueNotification({
          owner: ms.owner,
          type: 'milestone',
          title:
            ms.category === 'Anniversary'
              ? 'Anniversary Reminder ♡'
              : ms.category === 'Birthday'
              ? 'Birthday Milestone Reminder 🎂'
              : 'Upcoming Milestone Reminder ✨',
          message: `"${ms.title}" is coming up (${targetDate.toDateString()}).`,
          link: '/app/milestones',
          dedupeKey: `milestone:${ms._id}:${currentYear}`,
          metadata: { milestoneId: ms._id },
        });
        createdCount += 1;
      }
      ms.reminderSentForYear = currentYear;
      await ms.save();
    }
  }

  // Personal User Birthday Reminders
  const usersWithBirthday = await User.find({
    birthday: { $ne: null },
    'preferences.birthdayReminders': { $ne: false },
  }).select('_id name birthday');

  for (const u of usersWithBirthday) {
    const b = new Date(u.birthday);
    if (b.getMonth() === now.getMonth() && b.getDate() === now.getDate()) {
      const created = await createUniqueNotification({
        owner: u._id,
        type: 'milestone',
        title: `Happy Birthday, ${u.name}! 🎂♡`,
        message: 'Wishing you a soft, memorable year ahead. Visit your Birthday Countdown keepsake!',
        link: '/app/birthday',
        dedupeKey: `user_birthday:${u._id}:${currentYear}`,
      });
      if (created) createdCount += 1;
    }
  }

  return createdCount;
}

/**
 * On the 1st of each month, notify users about monthly recap (and yearly recap in Jan) + habit reminders.
 */
async function processMonthlyRecapNotifications(now = new Date()) {
  if (now.getDate() !== 1) return 0;

  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthName = prev.toLocaleString('en-US', { month: 'long' });
  const users = await User.find({ 'preferences.monthlyRecapAlerts': { $ne: false } }).select('_id preferences');

  let count = 0;
  for (const u of users) {
    await createUniqueNotification({
      owner: u._id,
      type: 'monthly_recap',
      title: `Your ${prevMonthName} Recap Is Ready 🌸`,
      message: `Revisit your memories, moods, books, and highlights from ${prevMonthName}.`,
      link: `/app/recaps?year=${prev.getFullYear()}&month=${prev.getMonth() + 1}`,
      dedupeKey: `monthly_recap:${u._id}:${prev.getFullYear()}-${prev.getMonth() + 1}`,
      metadata: { year: prev.getFullYear(), month: prev.getMonth() + 1 },
    });
    count += 1;

    if (now.getMonth() === 0 && u.preferences?.yearlyRecapAlerts !== false) {
      await createUniqueNotification({
        owner: u._id,
        type: 'yearbook',
        title: `Your ${now.getFullYear() - 1} Dearly Wrapped & Yearbook Are Ready ✨`,
        message: `Celebrate your full ${now.getFullYear() - 1} story and export your keepsake PDF.`,
        link: `/app/wrapped?year=${now.getFullYear() - 1}`,
        dedupeKey: `yearly_recap:${u._id}:${now.getFullYear() - 1}`,
      });
    }
  }
  return count;
}

async function processHabitReminders(now = new Date()) {
  const dayKey = now.toISOString().slice(0, 10);
  const habits = await Habit.find({ reminderEnabled: true, isArchived: false }).select('owner title');
  let count = 0;
  for (const h of habits) {
    const user = await User.findById(h.owner).select('preferences');
    if (user?.preferences?.habitReminders === false) continue;
    const res = await createUniqueNotification({
      owner: h.owner,
      type: 'account',
      title: `Gentle Ritual Reminder: ${h.title}`,
      message: 'Take a mindful moment for yourself today ♡',
      link: '/app/habits',
      dedupeKey: `habit:${h._id}:${dayKey}`,
    });
    if (res) count += 1;
  }
  return count;
}

async function processMemoryCapsuleUnlocks(now = new Date()) {
  const dueCapsules = await MemoryCapsule.find({
    status: 'active',
    openMode: 'scheduled',
    isUnlocked: false,
    unlockDate: { $ne: null, $lte: now },
  }).populate('sender', 'name username');

  let count = 0;
  for (const cap of dueCapsules) {
    cap.isUnlocked = true;
    cap.unlockedAt = now;
    cap.unlockNotificationSent = true;
    await cap.save();

    for (const rec of cap.recipients || []) {
      const blocked = await isBlockedBetween(cap.sender?._id || cap.sender, rec.user);
      if (blocked) continue;
      await createUniqueNotification({
        owner: rec.user,
        type: 'memory_capsule',
        title: `A Memory Capsule Unlocked ♡`,
        message: `${cap.sender?.name || 'Someone special'} sent you "${cap.title}" — it is ready to open today.`,
        link: '/app/inbox?tab=capsules',
        dedupeKey: `capsule_unlock:${cap._id}:${rec.user}`,
        metadata: { capsuleId: cap._id },
      });
      count += 1;
    }
  }
  return count;
}

async function processScheduledBirthdayLetters(now = new Date()) {
  const dueLetters = await RecipientLetter.find({
    deletedAt: null,
    status: 'scheduled',
    scheduledDeliveryDate: { $ne: null, $lte: now },
    recipientUser: { $ne: null },
  }).populate('owner', 'name username');

  let count = 0;
  for (const letter of dueLetters) {
    letter.status = 'sent';
    letter.deliveredAt = now;
    await letter.save();

    const blocked = await isBlockedBetween(letter.owner?._id || letter.owner, letter.recipientUser);
    if (blocked) continue;

    await createUniqueNotification({
      owner: letter.recipientUser,
      type: letter.isBirthdayLetter ? 'birthday_letter' : 'letter',
      title: letter.isBirthdayLetter ? 'A Birthday Letter Arrived 🎂♡' : 'A Scheduled Letter Arrived 💌',
      message: `${letter.owner?.name || 'A friend'} sent you "${letter.title}".`,
      link: '/app/inbox?tab=letters',
      dedupeKey: `scheduled_letter:${letter._id}`,
      metadata: { letterId: letter._id },
    });
    count += 1;
  }
  return count;
}

let scheduledTasks = [];

function startScheduler() {
  if (process.env.NODE_ENV === 'test') return;

  const runCycle = async () => {
    try {
      await recordJobRun('future_letter_unlocks', () => processFutureLetterUnlocks());
      await recordJobRun('memory_capsule_unlocks', () => processMemoryCapsuleUnlocks());
      await recordJobRun('scheduled_birthday_letters', () => processScheduledBirthdayLetters());
      await recordJobRun('milestone_reminders', () => processMilestoneReminders());
    } catch (err) {
      console.error('Scheduler error:', err.message);
    }
  };

  // Run recovery pass on startup so capsules/letters due while offline unlock promptly
  setTimeout(runCycle, 3000);

  const unlockTask = cron.schedule('*/5 * * * *', runCycle);

  const dailyTask = cron.schedule('0 8 * * *', async () => {
    try {
      await recordJobRun('monthly_recaps', () => processMonthlyRecapNotifications());
      await recordJobRun('habit_reminders', () => processHabitReminders());
    } catch (err) {
      console.error('Daily scheduler error:', err.message);
    }
  });

  scheduledTasks = [unlockTask, dailyTask];
}

function stopScheduler() {
  scheduledTasks.forEach((t) => t.stop());
  scheduledTasks = [];
}

module.exports = {
  startScheduler,
  stopScheduler,
  processFutureLetterUnlocks,
  processMemoryCapsuleUnlocks,
  processScheduledBirthdayLetters,
  processMilestoneReminders,
  processMonthlyRecapNotifications,
  processHabitReminders,
};
