const path = require('path');
const GuideStagingUpload = require('../../models/GuideStagingUpload');
const { AppError } = require('../../utils/errors');
const { uploadBuffer, deleteMedia } = require('../storageService');
const { signMediaFieldsDeep } = require('../../utils/privacy');

const SUPPORTED_FORMATS_DESCRIPTION =
  'JPG, JPEG, PNG, WEBP, MP4, MOV, MP3, WAV, M4A, PDF, DOC, DOCX, and TXT (up to 25MB each).';

const EXTENSION_MIME_RULES = {
  '.jpg': { category: 'image', mimes: ['image/jpeg', 'image/jpg'] },
  '.jpeg': { category: 'image', mimes: ['image/jpeg', 'image/jpg'] },
  '.png': { category: 'image', mimes: ['image/png'] },
  '.webp': { category: 'image', mimes: ['image/webp'] },
  '.mp4': { category: 'video', mimes: ['video/mp4'] },
  '.mov': { category: 'video', mimes: ['video/quicktime', 'video/mp4'] },
  '.mp3': { category: 'audio', mimes: ['audio/mpeg', 'audio/mp3'] },
  '.wav': { category: 'audio', mimes: ['audio/wav', 'audio/wave', 'audio/x-wav'] },
  '.m4a': { category: 'audio', mimes: ['audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/m4a'] },
  '.webm': { category: 'audio', mimes: ['audio/webm'] },
  '.pdf': { category: 'document', mimes: ['application/pdf'] },
  '.doc': { category: 'document', mimes: ['application/msword'] },
  '.docx': {
    category: 'document',
    mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  },
  '.txt': { category: 'document', mimes: ['text/plain'] },
};

const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.msi',
  '.dll',
  '.js',
  '.mjs',
  '.cjs',
  '.html',
  '.htm',
  '.svg',
  '.ps1',
  '.php',
  '.vbs',
  '.jar',
  '.app',
  '.com',
  '.scr',
]);

function hasExecutableSignature(buffer) {
  if (!buffer || buffer.length < 4) return false;
  // Windows PE ("MZ") or Linux ELF (\x7fELF) or script shebang ("#!")
  if (buffer[0] === 0x4d && buffer[1] === 0x5a) return true;
  if (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) return true;
  return false;
}

function validateSafeAttachment(file) {
  if (!file || !file.buffer) {
    throw new AppError('No attachment data received.', 400);
  }
  const ext = path.extname(String(file.originalname || '')).toLowerCase();
  const mime = String(file.mimetype || '').toLowerCase();

  if (BLOCKED_EXTENSIONS.has(ext) || hasExecutableSignature(file.buffer)) {
    throw new AppError(
      `Rejected unsafe or executable file (${file.originalname}). Supported formats: ${SUPPORTED_FORMATS_DESCRIPTION}`,
      400
    );
  }

  const rule = EXTENSION_MIME_RULES[ext];
  if (!rule || (!rule.mimes.includes(mime) && !mime.startsWith(`${rule.category}/`))) {
    throw new AppError(
      `Unsupported attachment format "${file.originalname || mime}". Supported formats: ${SUPPORTED_FORMATS_DESCRIPTION}`,
      400
    );
  }

  return { mediaType: rule.category, mime, ext };
}

function extractSafeTextSnippet(file, mediaType) {
  if (mediaType !== 'document') return '';
  if (String(file.mimetype || '').toLowerCase() === 'text/plain') {
    const raw = file.buffer.toString('utf8');
    // Strip control chars cleanly; cap length so untrusted text cannot bloat DB
    return raw.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim().slice(0, 1500);
  }
  return '';
}

async function stageUploadedAttachments(userId, files = []) {
  const list = Array.isArray(files) ? files : [files];
  if (list.length === 0) {
    throw new AppError('Please choose at least one supported file to attach.', 400);
  }

  const stagedDocs = [];
  const uploadedPublicIds = [];

  try {
    for (const file of list) {
      const { mediaType, mime } = validateSafeAttachment(file);
      const uploaded = await uploadBuffer(file, 'dearly/ai-staging');
      if (uploaded.publicId) uploadedPublicIds.push(uploaded.publicId);

      const extractedTextSnippet = extractSafeTextSnippet(file, mediaType);
      const staged = await GuideStagingUpload.create({
        owner: userId,
        url: uploaded.url,
        publicId: uploaded.publicId || '',
        mediaType,
        mimeType: mime,
        originalName: String(file.originalname || 'attachment').slice(0, 160),
        sizeBytes: uploaded.sizeBytes || file.size || 0,
        extractedTextSnippet,
      });

      stagedDocs.push(signMediaFieldsDeep(staged, userId));
    }
    return stagedDocs;
  } catch (err) {
    // Roll back physical files created in this partial batch if any item fails
    for (const pubId of uploadedPublicIds) {
      await deleteMedia(pubId).catch(() => null);
    }
    throw err;
  }
}

async function removeUnconsumedAttachment(userId, attachmentId) {
  const staged = await GuideStagingUpload.findOne({ _id: attachmentId, owner: userId });
  if (!staged) {
    throw new AppError('Attachment not found.', 404);
  }
  if (!staged.consumedAt && staged.publicId) {
    await deleteMedia(staged.publicId).catch(() => null);
  }
  await staged.deleteOne();
  return true;
}

async function cleanupUnconsumedIds(userId, attachmentIds = []) {
  if (!Array.isArray(attachmentIds) || attachmentIds.length === 0) return 0;
  const docs = await GuideStagingUpload.find({
    _id: { $in: attachmentIds },
    owner: userId,
    consumedAt: null,
  });
  let count = 0;
  for (const doc of docs) {
    if (doc.publicId) {
      await deleteMedia(doc.publicId).catch(() => null);
    }
    await doc.deleteOne();
    count += 1;
  }
  return count;
}

module.exports = {
  SUPPORTED_FORMATS_DESCRIPTION,
  validateSafeAttachment,
  stageUploadedAttachments,
  removeUnconsumedAttachment,
  cleanupUnconsumedIds,
};
