
const app = require('../server/app');
const connectDB = require('../server/config/db');

module.exports = async (req, res) => {
  try {
    await connectDB();
    return app(req, res);
  } catch (error) {
    console.error('Vercel API initialization error:', error);

    return res.status(503).json({
      success: false,
      message: 'The API is temporarily unavailable. Please try again.',
    });
  }
};
