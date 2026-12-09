const express = require('express');
const { body } = require('express-validator');
const milestoneController = require('../controllers/milestoneController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', milestoneController.getMilestones);
router.post(
  '/',
  uploadImageOnly.single('photo'),
  [
    body('title').trim().notEmpty().withMessage('Milestone title is required'),
    body('eventDate').notEmpty().withMessage('Event date is required'),
    validate,
  ],
  milestoneController.createMilestone
);
router.put('/:id', uploadImageOnly.single('photo'), milestoneController.updateMilestone);
router.delete('/:id', milestoneController.deleteMilestone);

module.exports = router;
