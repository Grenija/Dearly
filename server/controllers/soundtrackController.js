const Soundtrack = require('../models/Soundtrack');
const { AppError, asyncHandler } = require('../utils/errors');
const { resolveDefaultVisibility } = require('../utils/privacy');

exports.getSongs = asyncHandler(async (req, res) => {
  const { playlistName, q } = req.query;
  const filter = { owner: req.user._id };
  if (playlistName) filter.playlistName = playlistName;
  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { artist: regex }, { associatedMemoryTitle: regex }, { notes: regex }];
  }

  const [songs, playlists] = await Promise.all([
    Soundtrack.find(filter).populate('journalEntry', 'title entryDate').sort({ memoryDate: -1 }),
    Soundtrack.distinct('playlistName', { owner: req.user._id }),
  ]);

  res.json({ success: true, songs, playlists });
});

exports.createSong = asyncHandler(async (req, res) => {
  const {
    title,
    artist,
    albumArtUrl,
    spotifyUrl,
    youtubeUrl,
    playlistName,
    associatedMemoryTitle,
    journalEntry,
    memoryDate,
    notes,
  } = req.body;

  const song = await Soundtrack.create({
    owner: req.user._id,
    title,
    artist,
    albumArtUrl: albumArtUrl || '',
    spotifyUrl: spotifyUrl || '',
    youtubeUrl: youtubeUrl || '',
    playlistName: playlistName || 'Everyday Sanctuary',
    associatedMemoryTitle: associatedMemoryTitle || '',
    journalEntry: journalEntry || null,
    memoryDate: memoryDate ? new Date(memoryDate) : new Date(),
    notes: notes || '',
    visibility: resolveDefaultVisibility(req.user, req.body.visibility),
  });

  res.status(201).json({ success: true, song });
});

exports.updateSong = asyncHandler(async (req, res) => {
  const song = await Soundtrack.findOne({ _id: req.params.id, owner: req.user._id });
  if (!song) throw new AppError('Song not found.', 404);

  const fields = [
    'title',
    'artist',
    'albumArtUrl',
    'spotifyUrl',
    'youtubeUrl',
    'playlistName',
    'associatedMemoryTitle',
    'notes',
  ];
  for (const f of fields) {
    if (req.body[f] !== undefined) song[f] = req.body[f];
  }
  if (req.body.memoryDate !== undefined) song.memoryDate = new Date(req.body.memoryDate);
  if (req.body.journalEntry !== undefined) song.journalEntry = req.body.journalEntry || null;

  await song.save();
  res.json({ success: true, song });
});

exports.deleteSong = asyncHandler(async (req, res) => {
  const song = await Soundtrack.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!song) throw new AppError('Song not found.', 404);
  res.json({ success: true, message: 'Song removed from soundtrack.' });
});
