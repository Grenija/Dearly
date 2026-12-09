const multer = require('multer');
const { AppError } = require('../utils/errors');

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const ALLOWED_AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/ogg',
  'audio/webm',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
];

const ALLOWED_DOCUMENT_TYPES = [
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const ALL_ALLOWED_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_VIDEO_TYPES,
  ...ALLOWED_AUDIO_TYPES,
  ...ALLOWED_DOCUMENT_TYPES,
];

const storage = multer.memoryStorage();

function createUploadMiddleware({ allowedTypes = ALL_ALLOWED_TYPES, maxSizeBytes = 50 * 1024 * 1024 } = {}) {
  return multer({
    storage,
    limits: {
      fileSize: maxSizeBytes,
      files: 10,
    },
    fileFilter: (req, file, cb) => {
      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new AppError(`Unsupported file type: ${file.mimetype}`, 400), false);
      }
    },
  });
}

const uploadAnyMedia = createUploadMiddleware({
  allowedTypes: ALL_ALLOWED_TYPES,
  maxSizeBytes: 50 * 1024 * 1024,
});

const uploadImageOnly = createUploadMiddleware({
  allowedTypes: ALLOWED_IMAGE_TYPES,
  maxSizeBytes: 10 * 1024 * 1024,
});

const uploadAudioOnly = createUploadMiddleware({
  allowedTypes: ALLOWED_AUDIO_TYPES,
  maxSizeBytes: 20 * 1024 * 1024,
});

module.exports = {
  uploadAnyMedia,
  uploadImageOnly,
  uploadAudioOnly,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  ALLOWED_AUDIO_TYPES,
};
