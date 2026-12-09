const express = require('express');
const { body } = require('express-validator');
const bucketListController = require('../controllers/bucketListController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', bucketListController.getBucketItems);
router.post(
  '/',
  uploadImageOnly.single('photo'),
  [body('title').trim().notEmpty().withMessage('Goal title is required'), validate],
  bucketListController.createBucketItem
);
router.put('/:id', uploadImageOnly.single('photo'), bucketListController.updateBucketItem);
router.delete('/:id', bucketListController.deleteBucketItem);

module.exports = router;
