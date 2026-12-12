const mongoose = require('mongoose');
const User = require('../../models/User');
const GuideStagingUpload = require('../../models/GuideStagingUpload');
const GuideConversation = require('../../models/GuideConversation');
const JournalEntry = require('../../models/JournalEntry');
const Memory = require('../../models/Memory');
const Album = require('../../models/Album');
const VoiceNote = require('../../models/VoiceNote');
const VisionBoard = require('../../models/VisionBoard');
const MemoryJar = require('../../models/MemoryJar');
const PersonalCollection = require('../../models/PersonalCollection');
const { AppError } = require('../../utils/errors');
const { sanitizeRichHtml, htmlToPlainText } = require('../../middleware/sanitize');
const { signMediaFieldsDeep } = require('../../utils/privacy');
const { cleanupUnconsumedIds } = require('./lumiAttachmentService');
const { styleWithPersonality } = require('./lumiPersonalities');

const DESTINATION_CATALOG = {
  memory_photo: {
    id: 'memory_photo',
    actionName: 'save_photo_memory',
    label: 'Photo Memory',
    route: '/app/memories?tab=gallery',
    acceptedTypes: ['image'],
  },
  memory_video: {
    id: 'memory_video',
    actionName: 'save_video_memory',
    label: 'Video Memory',
    route: '/app/memories?tab=gallery',
    acceptedTypes: ['video'],
  },
  album_create: {
    id: 'album_create',
    actionName: 'create_album',
    label: 'Create New Album',
    route: '/app/memories?tab=gallery',
    acceptedTypes: ['image', 'video'],
  },
  album_item: {
    id: 'album_item',
    actionName: 'add_to_album',
    label: 'Add to Existing Album',
    route: '/app/memories?tab=gallery',
    acceptedTypes: ['image', 'video'],
  },
  journal: {
    id: 'journal',
    actionName: 'create_journal_entry',
    label: 'Journal Entry',
    route: '/app/memories?tab=journal',
    acceptedTypes: ['image', 'video', 'audio', 'document'],
  },
  voice_note: {
    id: 'voice_note',
    actionName: 'save_voice_memory',
    label: 'Voice Memory',
    route: '/app/memories?tab=voice',
    acceptedTypes: ['audio'],
  },
  vision_board: {
    id: 'vision_board',
    actionName: 'add_to_vision_board',
    label: 'Vision Board',
    route: '/app/life?tab=vision-board',
    acceptedTypes: ['image'],
  },
  memory_jar: {
    id: 'memory_jar',
    actionName: 'save_to_memory_jar',
    label: 'Memory Jar',
    route: '/app/memories?tab=jar',
    acceptedTypes: ['image'],
  },
  collection: {
    id: 'collection',
    actionName: 'save_to_collection',
    label: 'My Collections',
    route: '/app/collections?tab=little-things',
    acceptedTypes: ['image'],
  },
};

function sanitizeSuggestionText(value = '', fallback = '') {
  const clean = String(value || '').trim().replace(/\s+/g, ' ');
  return clean || fallback;
}

function parseSuppliedDate(dateStr) {
  if (!dateStr) return new Date();
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function normalizeVisibilityChoice(vis, defaultPref = 'private') {
  const allowed = new Set(['only_me', 'private', 'followers', 'public', 'selected_people']);
  if (vis && allowed.has(vis)) return vis;
  return defaultPref === 'public' ? 'public' : 'only_me';
}

async function resolveAllowedUserIds(allowedUsernames = '') {
  const names = (Array.isArray(allowedUsernames)
    ? allowedUsernames
    : String(allowedUsernames || '').split(',')
  )
    .map((u) => u.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);

  if (names.length === 0) return [];
  const found = await User.find({ username: { $in: names } }).select('_id').lean();
  return found.map((u) => u._id);
}

async function prepareActionPreview({ user, destination, message = '', attachmentIds = [], draft = {}, conversationId = null }) {
  const meta = DESTINATION_CATALOG[destination];
  if (!meta) {
    throw new AppError('Please choose a valid Dearly destination for this memory.', 400);
  }

  const validIds = (Array.isArray(attachmentIds) ? attachmentIds : []).filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );
  const stagedFiles = validIds.length
    ? await GuideStagingUpload.find({ _id: { $in: validIds }, owner: user._id, consumedAt: null }).lean()
    : [];

  if (validIds.length !== stagedFiles.length) {
    throw new AppError('One or more attached files could not be verified or were already saved.', 403);
  }

  const [albums, visionBoards] = await Promise.all([
    Album.find({ owner: user._id }).select('title').sort({ createdAt: -1 }).limit(30).lean(),
    VisionBoard.find({ owner: user._id, deletedAt: null }).select('title year').sort({ createdAt: -1 }).limit(15).lean(),
  ]);

  const firstFile = stagedFiles[0];
  const baseName = firstFile?.originalName
    ? firstFile.originalName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim()
    : '';
  const extractedTextHint = stagedFiles.find((f) => f.extractedTextSnippet)?.extractedTextSnippet || '';

  const defaultTitle = sanitizeSuggestionText(
    draft.title,
    sanitizeSuggestionText(message.slice(0, 64), baseName || 'Untitled Memory')
  );
  const defaultContent = sanitizeSuggestionText(
    draft.content || draft.description,
    sanitizeSuggestionText(extractedTextHint || message)
  );

  const missingFields = [];
  if (destination === 'album_create' && !draft.newAlbumTitle && !draft.title && !baseName) {
    missingFields.push({ field: 'title', label: 'Album name' });
  }
  if (destination === 'album_item' && albums.length > 0 && !draft.albumId) {
    missingFields.push({ field: 'albumId', label: 'Select existing album' });
  }
  if (destination === 'album_item' && albums.length === 0) {
    missingFields.push({ field: 'newAlbumTitle', label: 'Name for a new album' });
  }
  if (destination === 'memory_jar' && !defaultContent) {
    missingFields.push({ field: 'content', label: 'Short memory note for your jar' });
  }

  const warnings = [];
  const incompatible = stagedFiles.filter((f) => !meta.acceptedTypes.includes(f.mediaType));
  if (incompatible.length > 0) {
    warnings.push(
      `${meta.label} accepts ${meta.acceptedTypes.join('/')} attachments. Unsupported files (${incompatible
        .map((i) => i.originalName)
        .join(', ')}) cannot be placed directly here unless saved to Journal Entry or removed.`
    );
  }
  if (
    (destination === 'memory_photo' || destination === 'memory_video' || destination === 'voice_note') &&
    stagedFiles.length === 0
  ) {
    warnings.push(`Please attach a ${meta.acceptedTypes[0]} file before confirming.`);
  }

  const preview = {
    destination,
    actionName: meta.actionName,
    destinationLabel: meta.label,
    destinationRoute: meta.route,
    title: defaultTitle,
    content: defaultContent,
    tags: Array.isArray(draft.tags) ? draft.tags : [],
    memoryDate: draft.memoryDate || '',
    visibility: normalizeVisibilityChoice(draft.visibility, user.preferences?.defaultVisibility),
    allowedUsernames: draft.allowedUsernames || '',
    albumId: draft.albumId || albums[0]?._id || '',
    newAlbumTitle: draft.newAlbumTitle || '',
    visionBoardId: draft.visionBoardId || visionBoards[0]?._id || '',
    mood: draft.mood || 'Peaceful',
    jarCategory: draft.jarCategory || 'Happy Moment',
    collectionCategory: draft.collectionCategory || 'Little Moments',
    attachments: signMediaFieldsDeep(stagedFiles, user._id),
  };

  if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
    await GuideConversation.findOneAndUpdate(
      { _id: conversationId, user: user._id, deletedAt: null },
      {
        $set: {
          pendingAction: {
            destination,
            attachmentIds: stagedFiles.map((f) => f._id),
            draft: preview,
            status: 'awaiting_confirmation',
            updatedAt: new Date(),
          },
        },
      }
    ).catch(() => null);
  }

  return {
    requiresConfirmation: true,
    preview,
    missingFields,
    warnings,
    albums,
    visionBoards,
  };
}

async function confirmAndExecuteAction({
  user,
  confirmed,
  destination,
  attachmentIds = [],
  data = {},
  conversationId = null,
}) {
  if (confirmed !== true) {
    throw new AppError('Explicit confirmation is required before saving anything to Dearly.', 400);
  }
  const meta = DESTINATION_CATALOG[destination];
  if (!meta) {
    throw new AppError('Unsupported save destination.', 400);
  }

  const validIds = (Array.isArray(attachmentIds) ? attachmentIds : []).filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );

  let stagedFiles = [];
  if (validIds.length > 0) {
    const ownedDocs = await GuideStagingUpload.find({ _id: { $in: validIds }, owner: user._id });
    if (ownedDocs.length !== validIds.length) {
      throw new AppError('You are not authorized to save one or more selected attachments.', 403);
    }
    const alreadyConsumed = ownedDocs.find((d) => d.consumedAt && d.consumedRecordId);
    if (alreadyConsumed) {
      const savedRoute = DESTINATION_CATALOG[alreadyConsumed.consumedDestination || destination]?.route || meta.route;
      return {
        alreadySaved: true,
        message: 'Already saved safely to your Dearly sanctuary ♡',
        destinationRoute: savedRoute,
        recordId: alreadyConsumed.consumedRecordId,
      };
    }
    stagedFiles = ownedDocs;
  }

  const visibility = normalizeVisibilityChoice(data.visibility, 'only_me');
  const allowedUsers =
    visibility === 'selected_people' ? await resolveAllowedUserIds(data.allowedUsernames) : [];

  const tags = Array.isArray(data.tags)
    ? data.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
    : String(data.tags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12);

  const title = sanitizeSuggestionText(data.title, 'Saved with Lumi');
  const textBody = sanitizeSuggestionText(data.content || data.description, '');
  const suppliedDate = parseSuppliedDate(data.memoryDate);

  let recordId = null;
  let destinationRoute = meta.route;

  if (destination === 'memory_photo' || destination === 'memory_video' || destination === 'album_item' || destination === 'album_create') {
    if (destination === 'album_create' || (destination === 'album_item' && !data.albumId && data.newAlbumTitle)) {
      const cover = stagedFiles.find((f) => f.mediaType === 'image');
      const album = await Album.create({
        owner: user._id,
        title: sanitizeSuggestionText(data.newAlbumTitle || data.title, 'Lumi Album'),
        description: textBody,
        coverUrl: cover ? cover.url : '',
        coverPublicId: cover ? cover.publicId : '',
        tags,
        visibility: visibility === 'only_me' ? 'private' : visibility,
        allowedUsers,
      });
      recordId = album._id;

      // Save all compatible image/video attachments into the newly created album!
      const mediaFiles = stagedFiles.filter((f) => f.mediaType === 'image' || f.mediaType === 'video');
      for (const mf of mediaFiles) {
        await Memory.create({
          owner: user._id,
          title: mediaFiles.length > 1 ? sanitizeSuggestionText(mf.originalName.replace(/\.[^/.]+$/, ''), title) : title,
          description: textBody,
          mediaUrl: mf.url,
          publicId: mf.publicId || '',
          mediaType: mf.mediaType === 'video' ? 'video' : 'photo',
          sizeBytes: mf.sizeBytes || 0,
          album: album._id,
          tags,
          visibility,
          allowedUsers,
          memoryDate: suppliedDate,
        });
      }
      destinationRoute = `/app/memories?tab=gallery&album=${album._id}`;
    } else {
      const mediaFiles = stagedFiles.filter((f) => f.mediaType === 'image' || f.mediaType === 'video');
      if (mediaFiles.length === 0) {
        throw new AppError('Please attach at least one supported photo or video first.', 400);
      }
      let targetAlbumId = null;
      if (destination === 'album_item' && data.albumId) {
        if (!mongoose.Types.ObjectId.isValid(data.albumId)) {
          throw new AppError('Invalid target album.', 400);
        }
        const album = await Album.findOne({ _id: data.albumId, owner: user._id });
        if (!album) throw new AppError('Selected album not found.', 404);
        targetAlbumId = album._id;
      }

      if (destination === 'memory_video' && !mediaFiles.some((f) => f.mediaType === 'video')) {
        throw new AppError('Selected attachment is not a supported video.', 400);
      }

      for (const mf of mediaFiles) {
        const mem = await Memory.create({
          owner: user._id,
          title: mediaFiles.length > 1 ? sanitizeSuggestionText(mf.originalName.replace(/\.[^/.]+$/, ''), title) : title,
          description: textBody,
          mediaUrl: mf.url,
          publicId: mf.publicId || '',
          mediaType: mf.mediaType === 'video' ? 'video' : 'photo',
          sizeBytes: mf.sizeBytes || 0,
          album: targetAlbumId,
          tags,
          visibility,
          allowedUsers,
          memoryDate: suppliedDate,
        });
        if (!recordId) recordId = mem._id;
      }
      if (targetAlbumId) {
        destinationRoute = `/app/memories?tab=gallery&album=${targetAlbumId}`;
      }
    }
  } else if (destination === 'journal') {
    const docSnippets = stagedFiles
      .filter((f) => f.mediaType === 'document')
      .map((f) => `Document attached: ${f.originalName}${f.extractedTextSnippet ? `\n${f.extractedTextSnippet}` : ''}`)
      .join('\n\n');
    const fullContent = [textBody || title, docSnippets].filter(Boolean).join('\n\n');
    const cleanHtml = sanitizeRichHtml(fullContent);
    const plainText = htmlToPlainText(cleanHtml);
    const entry = await JournalEntry.create({
      owner: user._id,
      title,
      content: cleanHtml,
      plainText,
      mood: data.mood || 'Peaceful',
      emotionTags: tags,
      visibility: visibility === 'only_me' ? 'private' : visibility,
      allowedUsers,
      photos: stagedFiles
        .filter((f) => f.mediaType === 'image')
        .map((f) => ({ url: f.url, publicId: f.publicId || '', sizeBytes: f.sizeBytes || 0 })),
      videos: stagedFiles
        .filter((f) => f.mediaType === 'video')
        .map((f) => ({ url: f.url, publicId: f.publicId || '', sizeBytes: f.sizeBytes || 0 })),
      voiceNotes: stagedFiles
        .filter((f) => f.mediaType === 'audio')
        .map((f) => ({ url: f.url, publicId: f.publicId || '', sizeBytes: f.sizeBytes || 0 })),
      entryDate: suppliedDate,
    });
    const verified = await JournalEntry.findById(entry._id).select('_id').lean();
    if (!verified) throw new AppError('Journal save verification failed.', 500);
    recordId = entry._id;
  } else if (destination === 'voice_note') {
    const audioFile = stagedFiles.find((f) => f.mediaType === 'audio');
    if (!audioFile) {
      throw new AppError('Please attach an audio recording (MP3, WAV, or M4A) for Voice Memories.', 400);
    }
    const voice = await VoiceNote.create({
      owner: user._id,
      title,
      description: textBody,
      category: 'Voice Note',
      noteType: 'audio',
      audioUrl: audioFile.url,
      publicId: audioFile.publicId || '',
      visibility: visibility === 'only_me' ? 'private' : visibility,
      allowedUsers,
      recordedAt: suppliedDate,
    });
    const verified = await VoiceNote.findById(voice._id).select('_id').lean();
    if (!verified) throw new AppError('Voice memory save verification failed.', 500);
    recordId = voice._id;
  } else if (destination === 'memory_jar') {
    const photo = stagedFiles.find((f) => f.mediaType === 'image');
    const jarNote = await MemoryJar.create({
      owner: user._id,
      note: textBody || title,
      category: data.jarCategory || 'Happy Moment',
      tags,
      photoUrl: photo ? photo.url : '',
      photoPublicId: photo ? photo.publicId : '',
      visibility,
      allowedUsers,
      memoryDate: suppliedDate,
    });
    const verified = await MemoryJar.findById(jarNote._id).select('_id').lean();
    if (!verified) throw new AppError('Memory Jar save verification failed.', 500);
    recordId = jarNote._id;
  } else if (destination === 'vision_board') {
    let board = null;
    if (data.visionBoardId && mongoose.Types.ObjectId.isValid(data.visionBoardId)) {
      board = await VisionBoard.findOne({ _id: data.visionBoardId, owner: user._id, deletedAt: null });
    }
    if (!board) {
      board = await VisionBoard.create({
        owner: user._id,
        title: `${suppliedDate.getFullYear()} Vision Board`,
        year: suppliedDate.getFullYear(),
        background: 'blush-linen',
        items: [],
        visibility: visibility === 'only_me' ? 'only_me' : visibility,
        allowedUsers,
      });
    }
    const imageFile = stagedFiles.find((f) => f.mediaType === 'image');
    board.items.push({
      id: new mongoose.Types.ObjectId().toString(),
      itemType: imageFile ? 'image' : 'affirmation',
      text: textBody || title,
      imageUrl: imageFile ? imageFile.url : '',
      publicId: imageFile ? imageFile.publicId : '',
      stickerIcon: '✨',
      color: 'blush',
      x: 24 + ((board.items.length * 14) % 45),
      y: 22 + ((board.items.length * 12) % 45),
    });
    await board.save();
    recordId = board._id;
  } else if (destination === 'collection') {
    const imageFile = stagedFiles.find((f) => f.mediaType === 'image');
    const colItem = await PersonalCollection.create({
      owner: user._id,
      title,
      category: sanitizeSuggestionText(data.collectionCategory, 'Little Moments'),
      notes: textBody,
      imageUrl: imageFile ? imageFile.url : '',
      imagePublicId: imageFile ? imageFile.publicId : '',
      tags,
      isFavorite: true,
      visibility,
      allowedUsers,
    });
    const verified = await PersonalCollection.findById(colItem._id).select('_id').lean();
    if (!verified) throw new AppError('Collection save verification failed.', 500);
    recordId = colItem._id;
  }

  if (stagedFiles.length > 0) {
    await GuideStagingUpload.updateMany(
      { _id: { $in: stagedFiles.map((f) => f._id) } },
      { $set: { consumedAt: new Date(), consumedRecordId: recordId, consumedDestination: destination } }
    );
  }

  if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
    await GuideConversation.findOneAndUpdate(
      { _id: conversationId, user: user._id, deletedAt: null },
      {
        $set: {
          'pendingAction.status': 'confirmed',
          'pendingAction.updatedAt': new Date(),
        },
      }
    ).catch(() => null);
  }

  return {
    alreadySaved: false,
    message: styleWithPersonality(user.preferences?.lumi?.personality, `Saved to your ${meta.label}!`),
    destination,
    destinationLabel: meta.label,
    destinationRoute,
    recordId,
  };
}

async function cancelPendingAction({ user, conversationId = null, attachmentIds = [] }) {
  let targetIds = Array.isArray(attachmentIds) ? attachmentIds : [];
  if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
    const conv = await GuideConversation.findOne({
      _id: conversationId,
      user: user._id,
      deletedAt: null,
    });
    if (conv) {
      if (targetIds.length === 0 && conv.pendingAction?.attachmentIds?.length) {
        targetIds = conv.pendingAction.attachmentIds.map((id) => String(id));
      }
      conv.pendingAction = {
        destination: '',
        attachmentIds: [],
        draft: null,
        status: 'cancelled',
        updatedAt: new Date(),
      };
      await conv.save();
    }
  }

  const deletedCount = await cleanupUnconsumedIds(user._id, targetIds);
  return { cancelled: true, deletedCount };
}

module.exports = {
  DESTINATION_CATALOG,
  prepareActionPreview,
  confirmAndExecuteAction,
  cancelPendingAction,
};
