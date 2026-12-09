const Notification = require('../models/Notification');
const { AppError, asyncHandler } = require('../utils/errors');

exports.getNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ owner: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50);

  const unreadCount = await Notification.countDocuments({
    owner: req.user._id,
    isRead: false,
  });

  res.json({ success: true, notifications, unreadCount });
});

exports.markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, owner: req.user._id },
    { $set: { isRead: true } },
    { new: true }
  );
  if (!notification) throw new AppError('Notification not found.', 404);
  res.json({ success: true, notification });
});

exports.markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ owner: req.user._id, isRead: false }, { $set: { isRead: true } });
  res.json({ success: true, message: 'All notifications marked as read.' });
});

exports.deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndDelete({
    _id: req.params.id,
    owner: req.user._id,
  });
  if (!notification) throw new AppError('Notification not found.', 404);
  res.json({ success: true, message: 'Notification removed.' });
});
