const express = require('express');
const { body } = require('express-validator');
const memoryJarController = require('../controllers/memoryJarController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', memoryJarController.getJarNotes);
router.get('/random', memoryJarController.pickRandomNote);
router.post(
  '/',
  uploadImageOnly.single('photo'),
  [body('note').trim().notEmpty().withMessage('Memory note is required'), validate],
  memoryJarController.createJarNote
);
router.put('/:id', uploadImageOnly.single('photo'), memoryJarController.updateJarNote);
router.delete('/:id', memoryJarController.deleteJarNote);

module.exports = router;
