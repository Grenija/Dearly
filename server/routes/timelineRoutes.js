const express = require('express');
const { body } = require('express-validator');
const timelineController = require('../controllers/timelineController');
const { protect, optionalAuth } = require('../middleware/auth');
const { uploadAnyMedia, uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.get('/', protect, timelineController.getTimelines);
router.post(
  '/',
  protect,
  uploadImageOnly.single('cover'),
  [body('title').trim().notEmpty().withMessage('Timeline title is required'), validate],
  timelineController.createTimeline
);
router.get('/:idOrSlug', optionalAuth, timelineController.getTimelineDetail);
router.put('/:id', protect, uploadImageOnly.single('cover'), timelineController.updateTimeline);
router.delete('/:id', protect, timelineController.deleteTimeline);

router.post(
  '/:id/items',
  protect,
  uploadAnyMedia.single('media'),
  [body('title').trim().notEmpty().withMessage('Memory title is required'), validate],
  timelineController.addTimelineItem
);
router.put('/:id/items/reorder', protect, timelineController.reorderTimelineItems);
router.put('/:id/items/:itemId', protect, uploadAnyMedia.single('media'), timelineController.updateTimelineItem);
router.delete('/:id/items/:itemId', protect, timelineController.deleteTimelineItem);

module.exports = router;
