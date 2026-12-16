const Memory = require('../models/Memory');
const Album = require('../models/Album');
const User = require('../models/User');
const { AppError, asyncHandler } = require('../utils/errors');
const { resolveDefaultVisibility } = require('../utils/privacy');
const { uploadBuffer, detectMediaType, deleteMedia } = require('../services/storageService');

async function resolveAllowedUsers(allowedUsernames, allowedUsers) {
  const ids = new Set(Array.isArray(allowedUsers) ? allowedUsers.map(String) : []);
  const names = (Array.isArray(allowedUsernames)
    ? allowedUsernames
    : typeof allowedUsernames === 'string'
      ? allowedUsernames.split(',')
      : []
  )
    .map((u) => u.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);
  if (names.length > 0) {
    const found = await User.find({ username: { $in: names } }).select('_id').lean();
    found.forEach((u) => ids.add(String(u._id)));
  }
  return Array.from(ids);
}

function parseTags(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      return value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
    }
  }
  return [];
}

exports.getMemories = asyncHandler(async (req, res) => {
  const { q, mediaType, album, isFavorite, startDate, endDate, tag, page = 1, limit = 18 } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };

  if (mediaType && ['photo', 'video'].includes(mediaType)) filter.mediaType = mediaType;
  if (album) filter.album = album === 'none' ? null : album;
  if (isFavorite === 'true') filter.isFavorite = true;
  if (tag) filter.tags = tag;

  if (startDate || endDate) {
    filter.memoryDate = {};
    if (startDate) filter.memoryDate.$gte = new Date(startDate);
    if (endDate) filter.memoryDate.$lte = new Date(endDate);
  }

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { location: regex }, { tags: regex }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(60, Math.max(1, Number(limit) || 18));
  const skip = (pageNum - 1) * limitNum;

  const [memories, total] = await Promise.all([
    Memory.find(filter)
      .populate('album', 'title')
      .populate('allowedUsers', 'username name')
      .sort({ memoryDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Memory.countDocuments(filter),
  ]);

  res.json({
    success: true,
    memories,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

exports.getRandomMemory = asyncHandler(async (req, res) => {
  const filter = { owner: req.user._id, deletedAt: null };
  const count = await Memory.countDocuments(filter);
  if (count === 0) return res.json({ success: true, memory: null });
  const memory = await Memory.findOne(filter).skip(Math.floor(Math.random() * count)).populate('album', 'title');
  return res.json({ success: true, memory });
});

exports.createMemories = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    album,
    memoryDate,
    location,
    locationLat,
    locationLng,
    tags,
    isFavorite,
    visibility,
    allowedUsers,
    allowedUsernames,
    mediaUrl,
    mediaType,
    comparisonMediaUrl,
    comparisonLabel,
  } = req.body;

  const resolvedAllowed = await resolveAllowedUsers(allowedUsernames, allowedUsers);

  if (album) {
    const ownedAlbum = await Album.findOne({ _id: album, owner: req.user._id });
    if (!ownedAlbum) throw new AppError('Album not found.', 404);
  }

  const created = [];

  if (Array.isArray(req.files) && req.files.length > 0) {
    for (let i = 0; i < req.files.length; i += 1) {
      const file = req.files[i];
      if (!file.buffer || file.buffer.length === 0) {
        throw new AppError('Captured or uploaded file appears empty. Please try again.', 400);
      }
      const detected = detectMediaType(file.mimetype, file.originalname);
      if (detected !== 'photo' && detected !== 'video') continue;
      const uploaded = await uploadBuffer(file, 'dearly/memories');
      const mem = await Memory.create({
        owner: req.user._id,
        title: title
          ? req.files.length > 1
            ? `${title} (${i + 1})`
            : title
          : file.originalname.replace(/\.[^.]+$/, ''),
        description: description || '',
        mediaType: detected,
        mediaUrl: uploaded.url,
        publicId: uploaded.publicId,
        sizeBytes: uploaded.sizeBytes || 0,
        comparisonMediaUrl: comparisonMediaUrl || '',
        comparisonLabel: comparisonLabel || '',
        album: album || null,
        memoryDate: memoryDate ? new Date(memoryDate) : new Date(),
        location: location || '',
        locationLat: locationLat ? Number(locationLat) : null,
        locationLng: locationLng ? Number(locationLng) : null,
        tags: parseTags(tags),
        isFavorite: isFavorite === true || isFavorite === 'true',
        visibility: resolveDefaultVisibility(req.user, visibility, 'only_me'),
        allowedUsers: resolvedAllowed,
      });
      created.push(mem);
    }
  } else if (mediaUrl) {
    const mem = await Memory.create({
      owner: req.user._id,
      title: title || 'Captured Moment',
      description: description || '',
      mediaType: mediaType === 'video' ? 'video' : 'photo',
      mediaUrl,
      comparisonMediaUrl: comparisonMediaUrl || '',
      comparisonLabel: comparisonLabel || '',
      album: album || null,
      memoryDate: memoryDate ? new Date(memoryDate) : new Date(),
      location: location || '',
      locationLat: locationLat ? Number(locationLat) : null,
      locationLng: locationLng ? Number(locationLng) : null,
      tags: parseTags(tags),
      isFavorite: isFavorite === true || isFavorite === 'true',
      visibility: resolveDefaultVisibility(req.user, visibility, 'only_me'),
      allowedUsers: resolvedAllowed,
    });
    created.push(mem);
  } else {
    throw new AppError('Please upload at least one photograph or video.', 400);
  }

  if (created.length === 0) {
    throw new AppError('No supported photo or video could be saved. Please use JPG, PNG, WebP, HEIC, or MP4.', 400);
  }

  res.status(201).json({
    success: true,
    memories: created,
    memory: created[0],
  });
});

exports.updateMemory = asyncHandler(async (req, res) => {
  const memory = await Memory.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!memory) throw new AppError('Memory not found.', 404);

  const {
    title,
    description,
    album,
    memoryDate,
    location,
    locationLat,
    locationLng,
    tags,
    isFavorite,
    visibility,
    allowedUsers,
    allowedUsernames,
    comparisonMediaUrl,
    comparisonLabel,
  } = req.body;

  if (album !== undefined && album !== '' && album !== null) {
    const ownedAlbum = await Album.findOne({ _id: album, owner: req.user._id });
    if (!ownedAlbum) throw new AppError('Album not found.', 404);
    memory.album = album;
  } else if (album === '' || album === null) {
    memory.album = null;
  }

  if (title !== undefined) memory.title = title;
  if (description !== undefined) memory.description = description;
  if (memoryDate !== undefined) memory.memoryDate = new Date(memoryDate);
  if (location !== undefined) memory.location = location;
  if (locationLat !== undefined) memory.locationLat = locationLat ? Number(locationLat) : null;
  if (locationLng !== undefined) memory.locationLng = locationLng ? Number(locationLng) : null;
  if (tags !== undefined) memory.tags = parseTags(tags);
  if (isFavorite !== undefined) memory.isFavorite = isFavorite === true || isFavorite === 'true';
  if (visibility !== undefined) memory.visibility = visibility;
  if (allowedUsers !== undefined || allowedUsernames !== undefined) {
    memory.allowedUsers = await resolveAllowedUsers(allowedUsernames, allowedUsers);
  }
  if (comparisonMediaUrl !== undefined) memory.comparisonMediaUrl = comparisonMediaUrl;
  if (comparisonLabel !== undefined) memory.comparisonLabel = comparisonLabel;

  await memory.save();
  res.json({ success: true, memory });
});

exports.deleteMemory = asyncHandler(async (req, res) => {
  const memory = await Memory.findOne({ _id: req.params.id, owner: req.user._id });
  if (!memory) throw new AppError('Memory not found.', 404);

  if (req.query.permanent === 'true') {
    await deleteMedia(memory.publicId);
    await memory.deleteOne();
  } else {
    memory.deletedAt = new Date();
    await memory.save();
  }
  res.json({ success: true, message: 'Memory removed.' });
});

// Albums
exports.getAlbums = asyncHandler(async (req, res) => {
  const albums = await Album.find({ owner: req.user._id }).sort({ createdAt: -1 }).lean();
  const counts = await Memory.aggregate([
    { $match: { owner: req.user._id, deletedAt: null, album: { $ne: null } } },
    { $group: { _id: '$album', count: { $sum: 1 }, preview: { $first: '$mediaUrl' } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c]));

  const enriched = albums.map((a) => {
    const info = countMap.get(String(a._id));
    return {
      ...a,
      memoryCount: info ? info.count : 0,
      coverUrl: a.coverUrl || (info ? info.preview : ''),
    };
  });

  res.json({ success: true, albums: enriched });
});

exports.createAlbum = asyncHandler(async (req, res) => {
  const { title, description, tags, visibility } = req.body;
  let coverUrl = req.body.coverUrl || '';
  let coverPublicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/albums');
    coverUrl = uploaded.url;
    coverPublicId = uploaded.publicId;
  }

  const album = await Album.create({
    owner: req.user._id,
    title,
    description: description || '',
    coverUrl,
    coverPublicId,
    tags: parseTags(tags),
    visibility: visibility || 'private',
  });

  res.status(201).json({ success: true, album });
});

exports.updateAlbum = asyncHandler(async (req, res) => {
  const album = await Album.findOne({ _id: req.params.id, owner: req.user._id });
  if (!album) throw new AppError('Album not found.', 404);

  const { title, description, tags, visibility } = req.body;
  if (title !== undefined) album.title = title;
  if (description !== undefined) album.description = description;
  if (tags !== undefined) album.tags = parseTags(tags);
  if (visibility !== undefined) album.visibility = visibility;

  if (req.file) {
    if (album.coverPublicId) await deleteMedia(album.coverPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/albums');
    album.coverUrl = uploaded.url;
    album.coverPublicId = uploaded.publicId;
  }

  await album.save();
  res.json({ success: true, album });
});

exports.deleteAlbum = asyncHandler(async (req, res) => {
  const album = await Album.findOne({ _id: req.params.id, owner: req.user._id });
  if (!album) throw new AppError('Album not found.', 404);

  await Memory.updateMany({ owner: req.user._id, album: album._id }, { $set: { album: null } });
  if (album.coverPublicId) await deleteMedia(album.coverPublicId);
  await album.deleteOne();

  res.json({ success: true, message: 'Album deleted.' });
});
