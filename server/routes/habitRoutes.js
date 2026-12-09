const express = require('express');
const { body } = require('express-validator');
const habitController = require('../controllers/habitController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', habitController.getHabits);
router.post(
  '/',
  [body('title').trim().notEmpty().withMessage('Habit title is required'), validate],
  habitController.createHabit
);
router.post('/:id/checkin', habitController.toggleCheckIn);
router.put('/:id', habitController.updateHabit);
router.delete('/:id', habitController.deleteHabit);

module.exports = router;
