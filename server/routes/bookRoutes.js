const express = require('express');
const { body } = require('express-validator');
const bookController = require('../controllers/bookController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', bookController.getBooks);
router.post(
  '/',
  uploadImageOnly.single('cover'),
  [
    body('title').trim().notEmpty().withMessage('Book title is required'),
    body('author').trim().notEmpty().withMessage('Author is required'),
    validate,
  ],
  bookController.createBook
);
router.post('/:id/session', bookController.logReadingSession);
router.put('/:id', uploadImageOnly.single('cover'), bookController.updateBook);
router.delete('/:id', bookController.deleteBook);

module.exports = router;
