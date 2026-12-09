const express = require('express');
const { body } = require('express-validator');
const soundtrackController = require('../controllers/soundtrackController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', soundtrackController.getSongs);
router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Song title is required'),
    body('artist').trim().notEmpty().withMessage('Artist is required'),
    validate,
  ],
  soundtrackController.createSong
);
router.put('/:id', soundtrackController.updateSong);
router.delete('/:id', soundtrackController.deleteSong);

module.exports = router;
