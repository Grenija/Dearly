const Book = require('../models/Book');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
const { resolveDefaultVisibility } = require('../utils/privacy');

function parseQuotes(value) {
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

function parseQuotedItems(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const match = line.match(/^(.*)\s+\[p\.?(\d+)\]$/i);
          if (match) return { text: match[1].trim(), page: Number(match[2]) };
          return { text: line, page: null };
        });
    }
  }
  return [];
}

exports.getBooks = asyncHandler(async (req, res) => {
  const { status, genre, customShelf, q, page = 1, limit = 24 } = req.query;
  const filter = { owner: req.user._id };

  if (status) filter.status = status;
  if (genre) filter.genre = genre;
  if (customShelf) filter.customShelf = customShelf;
  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { author: regex }, { genre: regex }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 24));
  const skip = (pageNum - 1) * limitNum;

  const now = new Date();
  const currentYear = now.getFullYear();
  const yearStart = new Date(currentYear, 0, 1);
  const monthStart = new Date(currentYear, now.getMonth(), 1);

  const [books, total, allBooks] = await Promise.all([
    Book.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limitNum),
    Book.countDocuments(filter),
    Book.find({ owner: req.user._id }).lean(),
  ]);

  const completedThisYear = allBooks.filter(
    (b) =>
      b.status === 'Completed' &&
      ((b.completionDate && new Date(b.completionDate) >= yearStart) ||
        (!b.completionDate && new Date(b.updatedAt) >= yearStart))
  ).length;

  const completedThisMonth = allBooks.filter(
    (b) =>
      b.status === 'Completed' &&
      ((b.completionDate && new Date(b.completionDate) >= monthStart) ||
        (!b.completionDate && new Date(b.updatedAt) >= monthStart))
  ).length;

  const totalPagesRead = allBooks.reduce((sum, b) => {
    if (b.status === 'Completed') return sum + (b.totalPages || b.currentPage || 0);
    return sum + (b.currentPage || 0);
  }, 0);

  let totalMinutesRead = 0;
  const sessionDays = new Set();
  for (const b of allBooks) {
    for (const s of b.readingSessions || []) {
      totalMinutesRead += s.minutes || 0;
      if (s.date) sessionDays.add(new Date(s.date).toISOString().slice(0, 10));
    }
    if (b.startDate) sessionDays.add(new Date(b.startDate).toISOString().slice(0, 10));
    if (b.completionDate) sessionDays.add(new Date(b.completionDate).toISOString().slice(0, 10));
  }

  const genreCounts = {};
  const customShelvesSet = new Set();
  for (const b of allBooks) {
    if (b.genre) genreCounts[b.genre] = (genreCounts[b.genre] || 0) + 1;
    if (b.customShelf) customShelvesSet.add(b.customShelf);
  }
  const genreStats = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));

  const ratedBooks = allBooks.filter((b) => b.rating > 0);
  const avgRating =
    ratedBooks.length > 0
      ? Number((ratedBooks.reduce((s, b) => s + b.rating, 0) / ratedBooks.length).toFixed(1))
      : 0;

  const statusCounts = allBooks.reduce((acc, b) => {
    acc[b.status] = (acc[b.status] || 0) + 1;
    return acc;
  }, {});

  const yearlyGoal = req.user.preferences?.yearlyReadingGoal || 12;
  const monthlyGoal = req.user.preferences?.monthlyReadingGoal || 2;

  res.json({
    success: true,
    books,
    stats: {
      totalBooks: allBooks.length,
      completedCount: statusCounts['Completed'] || 0,
      completedThisYear,
      completedThisMonth,
      yearlyGoal,
      monthlyGoal,
      totalPagesRead,
      totalMinutesRead,
      avgRating,
      statusCounts,
      genreStats,
      customShelves: Array.from(customShelvesSet),
      readingCalendarDays: Array.from(sessionDays),
    },
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

exports.createBook = asyncHandler(async (req, res) => {
  const {
    title,
    author,
    genre,
    customShelf,
    status,
    startDate,
    completionDate,
    currentPage,
    totalPages,
    rating,
    review,
    favoriteQuotes,
    quotedItems,
    notes,
  } = req.body;

  let coverUrl = req.body.coverUrl || '';
  let coverPublicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/books');
    coverUrl = uploaded.url;
    coverPublicId = uploaded.publicId;
  }

  const totalP = Math.max(0, Number(totalPages) || 0);
  let currentP = Math.max(0, Number(currentPage) || 0);
  if (status === 'Completed' && totalP > 0 && currentP === 0) {
    currentP = totalP;
  }

  const parsedQuoted = parseQuotedItems(quotedItems);
  const plainQuotes = parseQuotes(favoriteQuotes);
  const resolvedQuoted =
    parsedQuoted.length > 0
      ? parsedQuoted
      : plainQuotes.map((t) => ({ text: t, page: null }));

  const book = await Book.create({
    owner: req.user._id,
    title,
    author,
    coverUrl,
    coverPublicId,
    genre: genre || 'Fiction',
    customShelf: customShelf || '',
    status: status || 'Want to Read',
    startDate: startDate ? new Date(startDate) : null,
    completionDate: completionDate ? new Date(completionDate) : status === 'Completed' ? new Date() : null,
    currentPage: currentP,
    totalPages: totalP,
    rating: Math.min(5, Math.max(0, Number(rating) || 0)),
    review: review || '',
    favoriteQuotes: plainQuotes.length > 0 ? plainQuotes : resolvedQuoted.map((q) => q.text),
    quotedItems: resolvedQuoted,
    notes: notes || '',
    visibility: resolveDefaultVisibility(req.user, req.body.visibility),
  });

  res.status(201).json({ success: true, book });
});

exports.updateBook = asyncHandler(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) throw new AppError('Book not found.', 404);

  const fields = ['title', 'author', 'genre', 'customShelf', 'status', 'review', 'notes', 'coverUrl'];
  for (const field of fields) {
    if (req.body[field] !== undefined) book[field] = req.body[field];
  }

  if (req.body.startDate !== undefined) book.startDate = req.body.startDate ? new Date(req.body.startDate) : null;
  if (req.body.completionDate !== undefined) {
    book.completionDate = req.body.completionDate ? new Date(req.body.completionDate) : null;
  } else if (req.body.status === 'Completed' && !book.completionDate) {
    book.completionDate = new Date();
  }

  if (req.body.totalPages !== undefined) book.totalPages = Math.max(0, Number(req.body.totalPages) || 0);
  if (req.body.currentPage !== undefined) book.currentPage = Math.max(0, Number(req.body.currentPage) || 0);
  if (req.body.status === 'Completed' && book.totalPages > 0) {
    book.currentPage = book.totalPages;
  }
  if (req.body.rating !== undefined) book.rating = Math.min(5, Math.max(0, Number(req.body.rating) || 0));
  if (req.body.favoriteQuotes !== undefined) {
    book.favoriteQuotes = parseQuotes(req.body.favoriteQuotes);
  }
  if (req.body.quotedItems !== undefined) {
    book.quotedItems = parseQuotedItems(req.body.quotedItems);
    if (book.quotedItems.length > 0) {
      book.favoriteQuotes = book.quotedItems.map((q) => q.text);
    }
  }

  if (req.file) {
    if (book.coverPublicId) await deleteMedia(book.coverPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/books');
    book.coverUrl = uploaded.url;
    book.coverPublicId = uploaded.publicId;
  }

  await book.save();
  res.json({ success: true, book });
});

exports.logReadingSession = asyncHandler(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) throw new AppError('Book not found.', 404);

  const minutes = Math.max(1, Number(req.body.minutes) || 0);
  const pagesRead = Math.max(0, Number(req.body.pagesRead) || 0);

  book.readingSessions.push({ date: new Date(), minutes, pagesRead });
  if (pagesRead > 0) {
    book.currentPage = Math.min(book.totalPages || Infinity, (book.currentPage || 0) + pagesRead);
  }
  if (!book.startDate) book.startDate = new Date();
  await book.save();

  res.json({ success: true, book });
});

exports.deleteBook = asyncHandler(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) throw new AppError('Book not found.', 404);

  if (book.coverPublicId) await deleteMedia(book.coverPublicId);
  await book.deleteOne();
  res.json({ success: true, message: 'Book removed from your shelf.' });
});
