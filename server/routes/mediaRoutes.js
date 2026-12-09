const express = require('express');
const { body } = require('express-validator');
const mediaController = require('../controllers/mediaController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', mediaController.getMediaItems);
router.post(
  '/',
  uploadImageOnly.single('poster'),
  [body('title').trim().notEmpty().withMessage('Title is required'), validate],
  mediaController.createMediaItem
);
router.post('/:id/episodes', mediaController.addEpisodes);
router.patch('/:id/episodes/:episodeId/toggle', mediaController.toggleEpisode);
router.put('/:id', uploadImageOnly.single('poster'), mediaController.updateMediaItem);
router.delete('/:id', mediaController.deleteMediaItem);

module.exports = router;
