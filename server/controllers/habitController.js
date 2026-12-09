const Habit = require('../models/Habit');
const HabitLog = require('../models/HabitLog');
const { AppError, asyncHandler } = require('../utils/errors');

function toDateKey(d = new Date()) {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function computeGentleStreak(dateKeys = []) {
  if (!dateKeys.length) return 0;
  const set = new Set(dateKeys);
  let streak = 0;
  const cursor = new Date();
  // Count from today or yesterday so missing today doesn't immediately feel harsh
  if (!set.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (set.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

exports.getHabits = asyncHandler(async (req, res) => {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);

  const [habits, logs] = await Promise.all([
    Habit.find({ owner: req.user._id, isArchived: false }).sort({ createdAt: 1 }).lean(),
    HabitLog.find({
      owner: req.user._id,
      completed: true,
      dateKey: { $gte: toDateKey(thirtyDaysAgo) },
    }).lean(),
  ]);

  const todayKey = toDateKey(now);
  const weekKeyStart = toDateKey(sevenDaysAgo);

  const enriched = habits.map((h) => {
    const hLogs = logs.filter((l) => String(l.habit) === String(h._id));
    const dateKeys = hLogs.map((l) => l.dateKey);
    const weeklyCount = dateKeys.filter((k) => k >= weekKeyStart).length;
    const monthlyCount = dateKeys.length;
    return {
      ...h,
      completedToday: dateKeys.includes(todayKey),
      gentleStreak: computeGentleStreak(dateKeys),
      weeklyCount,
      monthlyCount,
      recentDateKeys: dateKeys,
    };
  });

  const totalCheckInsThisMonth = logs.length;
  const completedTodayCount = enriched.filter((h) => h.completedToday).length;

  res.json({
    success: true,
    todayKey,
    habits: enriched,
    stats: {
      totalHabits: enriched.length,
      completedTodayCount,
      totalCheckInsThisMonth,
    },
  });
});

exports.createHabit = asyncHandler(async (req, res) => {
  const { title, category, icon, color, targetDaysPerWeek, reminderEnabled, reminderTime } = req.body;
  const habit = await Habit.create({
    owner: req.user._id,
    title,
    category: category || 'Self-Care',
    icon: icon || '🌸',
    color: color || 'blush',
    targetDaysPerWeek: Math.min(7, Math.max(1, Number(targetDaysPerWeek) || 5)),
    reminderEnabled: Boolean(reminderEnabled),
    reminderTime: reminderTime || '09:00',
  });
  res.status(201).json({ success: true, habit });
});

exports.toggleCheckIn = asyncHandler(async (req, res) => {
  const habit = await Habit.findOne({ _id: req.params.id, owner: req.user._id });
  if (!habit) throw new AppError('Habit not found.', 404);

  const dateKey = req.body.dateKey || toDateKey(new Date());
  const existing = await HabitLog.findOne({ habit: habit._id, dateKey });

  if (existing) {
    await existing.deleteOne();
    return res.json({ success: true, completed: false, dateKey });
  }

  await HabitLog.create({
    owner: req.user._id,
    habit: habit._id,
    dateKey,
    completed: true,
    note: req.body.note || '',
  });
  return res.json({ success: true, completed: true, dateKey });
});

exports.updateHabit = asyncHandler(async (req, res) => {
  const habit = await Habit.findOne({ _id: req.params.id, owner: req.user._id });
  if (!habit) throw new AppError('Habit not found.', 404);

  const fields = ['title', 'category', 'icon', 'color', 'reminderTime'];
  for (const f of fields) {
    if (req.body[f] !== undefined) habit[f] = req.body[f];
  }
  if (req.body.targetDaysPerWeek !== undefined) {
    habit.targetDaysPerWeek = Math.min(7, Math.max(1, Number(req.body.targetDaysPerWeek) || 5));
  }
  if (req.body.reminderEnabled !== undefined) {
    habit.reminderEnabled = Boolean(req.body.reminderEnabled);
  }
  if (req.body.isArchived !== undefined) {
    habit.isArchived = Boolean(req.body.isArchived);
  }

  await habit.save();
  res.json({ success: true, habit });
});

exports.deleteHabit = asyncHandler(async (req, res) => {
  const habit = await Habit.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!habit) throw new AppError('Habit not found.', 404);
  await HabitLog.deleteMany({ habit: habit._id });
  res.json({ success: true, message: 'Habit removed.' });
});
