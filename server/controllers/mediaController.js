const MediaItem = require('../models/MediaItem');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
const { resolveDefaultVisibility } = require('../utils/privacy');

function parseList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      return value
        .split('\n')
        .map((v) => v.trim())
        .filter(Boolean);
    }
  }
  return [];
}

exports.getMediaItems = asyncHandler(async (req, res) => {
  const { category, status, genre, customWatchlist, q, page = 1, limit = 24 } = req.query;
  const filter = { owner: req.user._id };

  if (category) filter.category = category;
  if (status) filter.status = status;
  if (genre) filter.genre = genre;
  if (customWatchlist) filter.customWatchlist = customWatchlist;
  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { genre: regex }, { review: regex }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 24));
  const skip = (pageNum - 1) * limitNum;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [items, total, allItems] = await Promise.all([
    MediaItem.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limitNum),
    MediaItem.countDocuments(filter),
    MediaItem.find({ owner: req.user._id }).lean(),
  ]);

  const totalMoviesWatched = allItems.filter(
    (m) => m.category === 'Movie' && m.status === 'Completed'
  ).length;
  const totalSeriesCompleted = allItems.filter(
    (m) => (m.category === 'TV Show' || m.category === 'Anime') && m.status === 'Completed'
  ).length;
  const totalDocumentaries = allItems.filter(
    (m) => m.category === 'Documentary' && m.status === 'Completed'
  ).length;

  let totalEpisodesWatched = 0;
  let totalWatchMinutes = 0;
  const customWatchlistsSet = new Set();
  const genreCounts = {};

  for (const m of allItems) {
    if (m.genre) genreCounts[m.genre] = (genreCounts[m.genre] || 0) + 1;
    if (m.customWatchlist) customWatchlistsSet.add(m.customWatchlist);

    const watchedEps = (m.episodes || []).filter((e) => e.watched).length;
    totalEpisodesWatched += watchedEps;

    if (m.category === 'Movie' || m.category === 'Documentary') {
      if (m.status === 'Completed') {
        totalWatchMinutes += (m.totalRuntimeMinutes || 110) * (1 + (m.rewatchCount || 0));
      }
    } else {
      totalWatchMinutes += watchedEps * (m.episodeRuntimeMinutes || 45);
    }
  }

  const monthlyWatchedCount = allItems.filter(
    (m) => m.status === 'Completed' && m.dateWatched && new Date(m.dateWatched) >= monthStart
  ).length;

  const favoriteGenres = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count }));

  res.json({
    success: true,
    items,
    stats: {
      totalItems: allItems.length,
      totalMoviesWatched,
      totalSeriesCompleted,
      totalDocumentaries,
      totalEpisodesWatched,
      totalWatchMinutes,
      monthlyWatchedCount,
      customWatchlists: Array.from(customWatchlistsSet),
      favoriteGenres,
    },
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

exports.createMediaItem = asyncHandler(async (req, res) => {
  const {
    title,
    category,
    genre,
    customWatchlist,
    releaseYear,
    status,
    totalSeasons,
    episodeRuntimeMinutes,
    totalRuntimeMinutes,
    rating,
    review,
    favoriteCharacters,
    favoriteScenes,
    memorableQuotes,
    notes,
    dateWatched,
    rewatchCount,
  } = req.body;

  let posterUrl = req.body.posterUrl || '';
  let posterPublicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/media');
    posterUrl = uploaded.url;
    posterPublicId = uploaded.publicId;
  }

  const item = await MediaItem.create({
    owner: req.user._id,
    title,
    posterUrl,
    posterPublicId,
    category: category || 'Movie',
    genre: genre || 'Drama',
    customWatchlist: customWatchlist || '',
    releaseYear: releaseYear ? Number(releaseYear) : null,
    status: status || 'Want to Watch',
    totalSeasons: Math.max(1, Number(totalSeasons) || 1),
    episodeRuntimeMinutes: Math.max(0, Number(episodeRuntimeMinutes) || 45),
    totalRuntimeMinutes: Math.max(0, Number(totalRuntimeMinutes) || 110),
    rating: Math.min(5, Math.max(0, Number(rating) || 0)),
    review: review || '',
    favoriteCharacters: parseList(favoriteCharacters),
    favoriteScenes: parseList(favoriteScenes),
    memorableQuotes: parseList(memorableQuotes),
    notes: notes || '',
    dateWatched: dateWatched ? new Date(dateWatched) : status === 'Completed' ? new Date() : null,
    rewatchCount: Math.max(0, Number(rewatchCount) || 0),
    visibility: resolveDefaultVisibility(req.user, req.body.visibility),
  });

  res.status(201).json({ success: true, item });
});

exports.updateMediaItem = asyncHandler(async (req, res) => {
  const item = await MediaItem.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError('Media item not found.', 404);

  const fields = ['title', 'category', 'genre', 'customWatchlist', 'status', 'review', 'notes', 'posterUrl'];
  for (const field of fields) {
    if (req.body[field] !== undefined) item[field] = req.body[field];
  }

  if (req.body.releaseYear !== undefined) {
    item.releaseYear = req.body.releaseYear ? Number(req.body.releaseYear) : null;
  }
  if (req.body.totalSeasons !== undefined) {
    item.totalSeasons = Math.max(1, Number(req.body.totalSeasons) || 1);
  }
  if (req.body.episodeRuntimeMinutes !== undefined) {
    item.episodeRuntimeMinutes = Math.max(0, Number(req.body.episodeRuntimeMinutes) || 0);
  }
  if (req.body.totalRuntimeMinutes !== undefined) {
    item.totalRuntimeMinutes = Math.max(0, Number(req.body.totalRuntimeMinutes) || 0);
  }
  if (req.body.rating !== undefined) {
    item.rating = Math.min(5, Math.max(0, Number(req.body.rating) || 0));
  }
  if (req.body.favoriteCharacters !== undefined) {
    item.favoriteCharacters = parseList(req.body.favoriteCharacters);
  }
  if (req.body.favoriteScenes !== undefined) {
    item.favoriteScenes = parseList(req.body.favoriteScenes);
  }
  if (req.body.memorableQuotes !== undefined) {
    item.memorableQuotes = parseList(req.body.memorableQuotes);
  }
  if (req.body.dateWatched !== undefined) {
    item.dateWatched = req.body.dateWatched ? new Date(req.body.dateWatched) : null;
  } else if (req.body.status === 'Completed' && !item.dateWatched) {
    item.dateWatched = new Date();
  }
  if (req.body.rewatchCount !== undefined) {
    const nextCount = Math.max(0, Number(req.body.rewatchCount) || 0);
    if (nextCount > item.rewatchCount) {
      item.rewatchHistory.push(new Date());
    }
    item.rewatchCount = nextCount;
  }

  if (req.file) {
    if (item.posterPublicId) await deleteMedia(item.posterPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/media');
    item.posterUrl = uploaded.url;
    item.posterPublicId = uploaded.publicId;
  }

  await item.save();
  res.json({ success: true, item });
});

exports.addEpisodes = asyncHandler(async (req, res) => {
  const item = await MediaItem.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError('Media item not found.', 404);

  const { season = 1, count = 1, startEpisode = 1, title = '', watched = false } = req.body;
  const seasonNum = Math.max(1, Number(season) || 1);
  const totalAdd = Math.min(50, Math.max(1, Number(count) || 1));
  const startEp = Math.max(1, Number(startEpisode) || 1);

  for (let i = 0; i < totalAdd; i += 1) {
    const epNum = startEp + i;
    const exists = item.episodes.some((e) => e.season === seasonNum && e.episode === epNum);
    if (!exists) {
      item.episodes.push({
        season: seasonNum,
        episode: epNum,
        title: totalAdd === 1 ? title : `Episode ${epNum}`,
        watched: Boolean(watched),
        watchedAt: watched ? new Date() : null,
      });
    }
  }
  if (seasonNum > item.totalSeasons) item.totalSeasons = seasonNum;
  await item.save();

  res.status(201).json({ success: true, item });
});

exports.toggleEpisode = asyncHandler(async (req, res) => {
  const item = await MediaItem.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError('Media item not found.', 404);

  const ep = item.episodes.id(req.params.episodeId);
  if (!ep) throw new AppError('Episode not found.', 404);

  ep.watched = !ep.watched;
  ep.watchedAt = ep.watched ? new Date() : null;
  await item.save();

  res.json({ success: true, item });
});

exports.deleteMediaItem = asyncHandler(async (req, res) => {
  const item = await MediaItem.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError('Media item not found.', 404);

  if (item.posterPublicId) await deleteMedia(item.posterPublicId);
  await item.deleteOne();
  res.json({ success: true, message: 'Media item deleted.' });
});
