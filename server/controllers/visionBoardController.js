const VisionBoard = require('../models/VisionBoard');
const { AppError, asyncHandler } = require('../utils/errors');
const { resolveDefaultVisibility } = require('../utils/privacy');
const { uploadBuffer, deleteMedia } = require('../services/storageService');

exports.getBoards = asyncHandler(async (req, res) => {
  const { year } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };
  if (year) filter.year = Number(year);

  const boards = await VisionBoard.find(filter).sort({ year: -1, updatedAt: -1 });
  res.json({ success: true, boards });
});

exports.createBoard = asyncHandler(async (req, res) => {
  const { title, year, background, items } = req.body;
  const board = await VisionBoard.create({
    owner: req.user._id,
    title,
    year: Number(year) || new Date().getFullYear(),
    background: background || 'blush-linen',
    items: Array.isArray(items) ? items : [],
    visibility: resolveDefaultVisibility(req.user, req.body.visibility),
  });
  res.status(201).json({ success: true, board });
});

exports.updateBoard = asyncHandler(async (req, res) => {
  const board = await VisionBoard.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!board) throw new AppError('Vision board not found.', 404);

  const { title, year, background, items } = req.body;
  if (title !== undefined) board.title = title;
  if (year !== undefined) board.year = Number(year);
  if (background !== undefined) board.background = background;
  if (Array.isArray(items)) board.items = items;

  await board.save();
  res.json({ success: true, board });
});

exports.addBoardItem = asyncHandler(async (req, res) => {
  const board = await VisionBoard.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!board) throw new AppError('Vision board not found.', 404);

  const { itemType = 'quote', text = '', stickerIcon = '✨', color = 'blush', x = 24, y = 24 } = req.body;
  let imageUrl = req.body.imageUrl || '';
  let publicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/vision');
    imageUrl = uploaded.url;
    publicId = uploaded.publicId;
  }

  const newItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    itemType,
    text,
    imageUrl,
    publicId,
    stickerIcon,
    color,
    x: Number(x) || 24,
    y: Number(y) || 24,
  };

  board.items.push(newItem);
  await board.save();
  res.status(201).json({ success: true, board, item: newItem });
});

exports.deleteBoard = asyncHandler(async (req, res) => {
  const board = await VisionBoard.findOne({ _id: req.params.id, owner: req.user._id });
  if (!board) throw new AppError('Vision board not found.', 404);

  if (req.query.permanent === 'true') {
    await Promise.all((board.items || []).map((i) => deleteMedia(i.publicId)));
    await board.deleteOne();
  } else {
    board.deletedAt = new Date();
    await board.save();
  }
  res.json({ success: true, message: 'Vision board deleted.' });
});
