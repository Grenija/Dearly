
const app = require('../server/app');
const connectDB = require('../server/config/db');

module.exports = async (req, res) => {
  try {
    // Connect to MongoDB before handling the API request.
    await connectDB();

    // Pass the original request to your existing Express application.
    return app(req, res);
  } catch (error) {
    console.error('Vercel API initialization error:', error);

    return res.status(503).json({
      success: false,
      message: 'The API is temporarily unavailable. Please try again.',
    });
  }
};
