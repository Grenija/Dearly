const mongoose = require('mongoose');

/**
 * Connect to MongoDB Atlas (or configured MongoDB URI).
 * Enforces strictQuery and clean error logging.
 */
async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not defined in environment variables.');
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(mongoUri, {
    autoIndex: true,
  });

  if (process.env.NODE_ENV !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}`);
  }
  return conn;
}

module.exports = connectDB;
