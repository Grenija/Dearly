const express = require('express');
const { body } = require('express-validator');
const visionBoardController = require('../controllers/visionBoardController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', visionBoardController.getBoards);
router.post(
  '/',
  [body('title').trim().notEmpty().withMessage('Board title is required'), validate],
  visionBoardController.createBoard
);
router.put('/:id', visionBoardController.updateBoard);
router.post('/:id/items', uploadImageOnly.single('image'), visionBoardController.addBoardItem);
router.delete('/:id', visionBoardController.deleteBoard);

module.exports = router;
