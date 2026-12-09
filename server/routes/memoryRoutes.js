const express = require('express');
const memoryController = require('../controllers/memoryController');
const { protect } = require('../middleware/auth');
const { uploadAnyMedia, uploadImageOnly } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

// Albums routes (mounted at /api/memories/albums and /api/albums)
router.get('/albums', memoryController.getAlbums);
router.post('/albums', uploadImageOnly.single('cover'), memoryController.createAlbum);
router.put('/albums/:id', uploadImageOnly.single('cover'), memoryController.updateAlbum);
router.delete('/albums/:id', memoryController.deleteAlbum);

router.get('/', memoryController.getMemories);
router.get('/random', memoryController.getRandomMemory);
router.post('/', uploadAnyMedia.array('files', 10), memoryController.createMemories);
router.put('/:id', memoryController.updateMemory);
router.delete('/:id', memoryController.deleteMemory);

module.exports = router;
