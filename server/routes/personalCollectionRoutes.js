const express = require('express');
const { body } = require('express-validator');
const personalCollectionController = require('../controllers/personalCollectionController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', personalCollectionController.getItems);
router.post(
  '/',
  uploadImageOnly.single('image'),
  [body('title').trim().notEmpty().withMessage('Item title is required'), validate],
  personalCollectionController.createItem
);
router.put('/:id', uploadImageOnly.single('image'), personalCollectionController.updateItem);
router.delete('/:id', personalCollectionController.deleteItem);

module.exports = router;
