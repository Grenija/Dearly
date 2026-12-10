
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const IS_VERCEL = process.env.VERCEL === '1';

// Create the local uploads directory only during local development.
// Vercel serverless functions must not depend on persistent local storage.
if (!IS_VERCEL && !fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function getExtensionFromMimetype(mimetype = '', originalName = '') {
  const extFromName = path.extname(originalName).toLowerCase();

  if (extFromName && /^[a-z0-9.]{2,6}$/.test(extFromName)) {
    return extFromName;
  }

  const map = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'video/quicktime': '.mov',
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/wav': '.wav',
    'audio/ogg': '.ogg',
    'audio/webm': '.webm',
    'audio/mp4': '.m4a',
    'application/pdf': '.pdf',
    'text/plain': '.txt',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  };

  return map[mimetype] || '.bin';
}

function detectMediaType(mimetype = '') {
  if (mimetype.startsWith('image/')) return 'photo';
  if (mimetype.startsWith('video/')) return 'video';
  if (mimetype.startsWith('audio/')) return 'audio';

  if (
    mimetype === 'application/pdf' ||
    mimetype === 'text/plain' ||
    mimetype.includes('wordprocessingml') ||
    mimetype === 'application/msword'
  ) {
    return 'document';
  }

  return 'other';
}

async function uploadBuffer(file, folder = 'dearly') {
  if (!file || !file.buffer) {
    throw new Error('No file buffer provided for upload.');
  }

  const mediaType = detectMediaType(file.mimetype);
  const sizeBytes = file.size || file.buffer.length || 0;

  // Use Cloudinary for production uploads.
  if (isCloudinaryConfigured()) {
    const resourceType =
      mediaType === 'photo'
        ? 'image'
        : mediaType === 'document'
          ? 'raw'
          : 'video';

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: resourceType,
        },
        (err, result) => {
          if (err) return reject(err);

          return resolve({
            url: result.secure_url,
            publicId: result.public_id,
            mediaType,
            sizeBytes,
          });
        }
      );

      stream.end(file.buffer);
    });
  }

  // Do not use local storage on Vercel.
  if (IS_VERCEL) {
    throw new Error(
      'Cloudinary is not configured. Production file uploads require Cloudinary configuration.'
    );
  }

  // Local fallback storage for development.
  const ext = getExtensionFromMimetype(file.mimetype, file.originalname);
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(UPLOADS_DIR, filename);

  await fs.promises.writeFile(fullPath, file.buffer);

  return {
    url: `/uploads/${filename}`,
    publicId: `local:${filename}`,
    mediaType,
    sizeBytes,
  };
}

async function deleteMedia(publicId) {
  if (!publicId) return;

  try {
    if (publicId.startsWith('local:')) {
      // Local files are only supported during local development.
      if (IS_VERCEL) return;

      const filename = publicId.replace('local:', '');
      const fullPath = path.join(UPLOADS_DIR, path.basename(filename));

      if (fs.existsSync(fullPath)) {
        await fs.promises.unlink(fullPath);
      }

      return;
    }

    if (isCloudinaryConfigured()) {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
      }).catch(() => null);

      await cloudinary.uploader.destroy(publicId, {
        resource_type: 'video',
      }).catch(() => null);

      await cloudinary.uploader.destroy(publicId, {
        resource_type: 'raw',
      }).catch(() => null);
    }
  } catch {
    // Non-fatal cleanup error.
  }
}

module.exports = {
  uploadBuffer,
  deleteMedia,
  detectMediaType,
};
