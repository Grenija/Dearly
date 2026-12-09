const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const MemoryJar = require('../models/MemoryJar');
const FutureLetter = require('../models/FutureLetter');
const Milestone = require('../models/Milestone');
const LifeChapter = require('../models/LifeChapter');
const VisionBoard = require('../models/VisionBoard');
const BucketList = require('../models/BucketList');
const RecipientLetter = require('../models/RecipientLetter');
const VoiceNote = require('../models/VoiceNote');
const ScheduledJob = require('../models/ScheduledJob');
const { AppError, asyncHandler } = require('../utils/errors');
const { deleteMedia } = require('../services/storageService');

const MODEL_MAP = {
  journal: { Model: JournalEntry, label: 'Diary Entry', titleField: 'title' },
  memory: { Model: Memory, label: 'Gallery Memory', titleField: 'title' },
  jar: { Model: MemoryJar, label: 'Memory Jar Note', titleField: 'note' },
  futureLetter: { Model: FutureLetter, label: 'Future Letter', titleField: 'title' },
  milestone: { Model: Milestone, label: 'Milestone', titleField: 'title' },
  chapter: { Model: LifeChapter, label: 'Life Chapter', titleField: 'title' },
  visionBoard: { Model: VisionBoard, label: 'Vision Board', titleField: 'title' },
  bucketList: { Model: BucketList, label: 'Bucket List Goal', titleField: 'title' },
  recipientLetter: { Model: RecipientLetter, label: 'Recipient Letter', titleField: 'title' },
  voiceNote: { Model: VoiceNote, label: 'Voice Note / Letter', titleField: 'title' },
};

async function permanentlyDestroyDoc(type, doc) {
  if (!doc) return;
  if (type === 'journal') {
    const media = [...(doc.photos || []), ...(doc.videos || []), ...(doc.voiceNotes || [])];
    await Promise.all(media.map((m) => deleteMedia(m.publicId)));
  } else if (type === 'memory') {
    await deleteMedia(doc.publicId);
  } else if (type === 'jar' || type === 'milestone' || type === 'bucketList') {
    await deleteMedia(doc.photoPublicId);
  } else if (type === 'chapter') {
    await deleteMedia(doc.coverPublicId);
  } else if (type === 'visionBoard') {
    await Promise.all((doc.items || []).map((i) => deleteMedia(i.publicId)));
  } else if (type === 'futureLetter') {
    await Promise.all((doc.attachments || []).map((a) => deleteMedia(a.publicId)));
  } else if (type === 'recipientLetter') {
    await Promise.all([...(doc.photos || []), ...(doc.voiceNotes || [])].map((m) => deleteMedia(m.publicId)));
  } else if (type === 'voiceNote') {
    await deleteMedia(doc.publicId);
  }
  await doc.deleteOne();
}

exports.getStorageSummary = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const [memories, entries, voiceNotes, letters, jobs] = await Promise.all([
    Memory.find({ owner: userId }).select('mediaType sizeBytes deletedAt').lean(),
    JournalEntry.find({ owner: userId }).select('photos videos voiceNotes deletedAt').lean(),
    VoiceNote.find({ owner: userId }).select('audioUrl').lean(),
    FutureLetter.find({ owner: userId }).select('attachments').lean(),
    ScheduledJob.find().sort({ lastRunAt: -1 }).lean(),
  ]);

  let photoBytes = 0;
  let videoBytes = 0;
  let audioBytes = 0;
  let otherBytes = 0;
  let fileCount = 0;

  for (const m of memories) {
    fileCount += 1;
    const sz = m.sizeBytes || 250 * 1024;
    if (m.mediaType === 'video') videoBytes += sz;
    else photoBytes += sz;
  }

  for (const e of entries) {
    for (const p of e.photos || []) {
      fileCount += 1;
      photoBytes += p.sizeBytes || 200 * 1024;
    }
    for (const v of e.videos || []) {
      fileCount += 1;
      videoBytes += v.sizeBytes || 1024 * 1024;
    }
    for (const a of e.voiceNotes || []) {
      fileCount += 1;
      audioBytes += a.sizeBytes || 150 * 1024;
    }
  }

  for (const vn of voiceNotes) {
    if (vn.audioUrl) {
      fileCount += 1;
      audioBytes += 180 * 1024;
    }
  }

  for (const fl of letters) {
    for (const att of fl.attachments || []) {
      fileCount += 1;
      const sz = att.sizeBytes || 200 * 1024;
      if (att.mediaType === 'video') videoBytes += sz;
      else if (att.mediaType === 'audio') audioBytes += sz;
      else if (att.mediaType === 'document') otherBytes += sz;
      else photoBytes += sz;
    }
  }

  const totalBytes = photoBytes + videoBytes + audioBytes + otherBytes;
  const limitBytes = req.user.preferences?.storageLimitBytes || 500 * 1024 * 1024;

  // Gather soft-deleted Recycle Bin items
  const trashResults = await Promise.all(
    Object.entries(MODEL_MAP).map(async ([type, cfg]) => {
      const docs = await cfg.Model.find({ owner: userId, deletedAt: { $ne: null } })
        .sort({ deletedAt: -1 })
        .lean();
      return docs
        .filter((d) => Boolean(d.deletedAt))
        .map((d) => ({
          type,
          typeLabel: cfg.label,
          id: d._id,
          title: String(d[cfg.titleField] || 'Untitled').slice(0, 100),
          deletedAt: d.deletedAt,
        }));
    })
  );

  const recycleBin = trashResults.flat().sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt));

  res.json({
    success: true,
    storage: {
      totalBytes,
      photoBytes,
      videoBytes,
      audioBytes,
      otherBytes,
      fileCount,
      limitBytes,
      retentionDays: req.user.preferences?.recycleBinRetentionDays || 30,
    },
    recycleBin,
    scheduledJobs: jobs,
  });
});

exports.restoreItem = asyncHandler(async (req, res) => {
  const { type, id } = req.body;
  const cfg = MODEL_MAP[type];
  if (!cfg) throw new AppError('Unsupported item type.', 400);

  const doc = await cfg.Model.findOneAndUpdate(
    { _id: id, owner: req.user._id, deletedAt: { $ne: null } },
    { $set: { deletedAt: null } },
    { new: true }
  );
  if (!doc) throw new AppError('Deleted item not found.', 404);

  res.json({ success: true, message: `${cfg.label} restored ♡` });
});

exports.permanentlyDeleteItem = asyncHandler(async (req, res) => {
  const { type, id } = req.body;
  const cfg = MODEL_MAP[type];
  if (!cfg) throw new AppError('Unsupported item type.', 400);

  const doc = await cfg.Model.findOne({ _id: id, owner: req.user._id });
  if (!doc) throw new AppError('Item not found.', 404);

  await permanentlyDestroyDoc(type, doc);
  res.json({ success: true, message: 'Permanently deleted and storage released.' });
});

exports.purgeExpired = asyncHandler(async (req, res) => {
  const retentionDays = req.user.preferences?.recycleBinRetentionDays || 30;
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  let purged = 0;

  for (const [type, cfg] of Object.entries(MODEL_MAP)) {
    const expired = await cfg.Model.find({
      owner: req.user._id,
      deletedAt: { $ne: null, $lte: cutoff },
    });
    for (const doc of expired) {
      await permanentlyDestroyDoc(type, doc);
      purged += 1;
    }
  }

  res.json({ success: true, purged, message: `Purged ${purged} expired item(s) older than ${retentionDays} days.` });
});

exports.exportByKind = asyncHandler(async (req, res) => {
  const { kind } = req.params;
  const userId = req.user._id;
  let data = null;

  if (kind === 'journal') {
    data = {
      exportedAt: new Date().toISOString(),
      entries: await JournalEntry.find({ owner: userId, deletedAt: null }).sort({ entryDate: -1 }).lean(),
    };
  } else if (kind === 'media') {
    data = {
      exportedAt: new Date().toISOString(),
      memories: await Memory.find({ owner: userId, deletedAt: null }).sort({ memoryDate: -1 }).lean(),
    };
  } else {
    throw new AppError('Unknown export type. Use journal or media.', 400);
  }

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="dearly-${kind}-export.json"`);
  res.send(JSON.stringify(data, null, 2));
});
