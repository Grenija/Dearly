const express = require('express');
const { body } = require('express-validator');
const lifeChapterController = require('../controllers/lifeChapterController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', lifeChapterController.getChapters);
router.put('/reorder', lifeChapterController.reorderChapters);
router.post(
  '/',
  uploadImageOnly.single('cover'),
  [body('title').trim().notEmpty().withMessage('Chapter title is required'), validate],
  lifeChapterController.createChapter
);
router.get('/:id', lifeChapterController.getChapterById);
router.put('/:id', uploadImageOnly.single('cover'), lifeChapterController.updateChapter);
router.delete('/:id', lifeChapterController.deleteChapter);

module.exports = router;
