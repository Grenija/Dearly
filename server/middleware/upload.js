const path = require('path');
const multer = require('multer');
const { AppError } = require('../utils/errors');

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/avif',
];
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

const EXTENSION_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function resolveSafeMimetype(mimetype = '', originalName = '') {
  const normalized = String(mimetype || '').split(';')[0].trim().toLowerCase();
  if (normalized && normalized !== 'application/octet-stream') {
    return normalized;
  }
  const ext = path.extname(String(originalName || '')).toLowerCase();
  return EXTENSION_TO_MIME[ext] || normalized;
}

const storage = multer.memoryStorage();

function createUploadMiddleware({ allowedTypes = ALL_ALLOWED_TYPES, maxSizeBytes = 50 * 1024 * 1024 } = {}) {
  return multer({
    storage,
    limits: {
      fileSize: maxSizeBytes,
      files: 10,
    },
    fileFilter: (req, file, cb) => {
      const resolvedMime = resolveSafeMimetype(file.mimetype, file.originalname);
      if (resolvedMime && allowedTypes.includes(resolvedMime)) {
        file.mimetype = resolvedMime;
        cb(null, true);
      } else {
        cb(new AppError(`Unsupported file type: ${file.mimetype || 'unknown'}`, 400), false);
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
