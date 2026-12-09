const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  uploadImageOnly.single('avatar'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('username')
      .trim()
      .matches(/^[a-zA-Z0-9_.-]{3,30}$/)
      .withMessage('Username must be 3-30 characters (letters, numbers, _, ., -)'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    validate,
  ],
  authController.register
);

router.post('/email/start', authController.startEmailSignup);
router.post('/email/complete', authController.completeEmailSignup);
router.post('/resend-verification', authController.resendVerification);
router.get('/email-health', authController.getEmailHealth);
router.get('/check-username', authController.checkUsernameAvailability);

router.get('/google/config', authController.getGoogleConfig);
router.post('/google', authController.googleAuth);

router.post(
  '/login',
  [body('password').notEmpty().withMessage('Password is required'), validate],
  authController.login
);

router.post('/2fa/verify-login', authController.verifyTwoFactorLogin);
router.post('/refresh', authController.refreshSession);
router.post('/logout', authController.logout);
router.post('/verify-email', authController.verifyEmail);

router.post(
  '/forgot-password',
  [body('email').isEmail().withMessage('Valid email is required'), validate],
  authController.forgotPassword
);
router.post(
  '/reset-password',
  [
    body('token').notEmpty().withMessage('Reset token is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    validate,
  ],
  authController.resetPassword
);

router.get('/me', protect, authController.getMe);
router.put('/profile', protect, uploadImageOnly.single('avatar'), authController.updateProfile);
router.put(
  '/change-password',
  protect,
  [body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters'), validate],
  authController.changePassword
);
router.post('/link-password', protect, authController.linkPassword);
router.post('/unlink-password', protect, authController.unlinkPassword);
router.post('/link-google', protect, authController.linkGoogle);
router.post('/unlink-google', protect, authController.unlinkGoogle);

router.post('/2fa/setup', protect, authController.setupTwoFactor);
router.post('/2fa/enable', protect, authController.enableTwoFactor);
router.post('/2fa/disable', protect, authController.disableTwoFactor);

router.get('/export-data', protect, authController.exportPersonalData);
router.delete('/account', protect, authController.deleteAccount);

module.exports = router;
