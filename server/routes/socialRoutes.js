const express = require('express');
const socialController = require('../controllers/socialController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/discover', optionalAuth, socialController.discoverUsers);
router.get('/explore', optionalAuth, socialController.explorePublicMemories);

router.post('/follow/:userId', protect, socialController.followUser);
router.delete('/follow/:userId', protect, socialController.unfollowUser);
router.get('/follow-requests', protect, socialController.getFollowRequests);
router.post('/follow-requests/:followId/respond', protect, socialController.respondToFollowRequest);
router.delete('/followers/:followerId', protect, socialController.removeFollower);
router.get('/users/:userId/followers', optionalAuth, socialController.listFollowers);
router.get('/users/:userId/following', optionalAuth, socialController.listFollowing);

router.get('/reactions', optionalAuth, socialController.getReactions);
router.post('/reactions', protect, socialController.toggleReaction);

router.get('/comments', optionalAuth, socialController.listComments);
router.post('/comments', protect, socialController.createComment);
router.put('/comments/:id', protect, socialController.updateComment);
router.delete('/comments/:id', protect, socialController.deleteComment);

router.post('/block/:userId', protect, socialController.blockUser);
router.delete('/block/:userId', protect, socialController.unblockUser);
router.get('/blocked', protect, socialController.getBlockedUsers);

router.post('/report', protect, socialController.submitReport);
router.get('/reports', protect, socialController.listModerationReports);
router.patch('/reports/:id', protect, socialController.resolveModerationReport);

module.exports = router;
