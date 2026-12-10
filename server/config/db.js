
const mongoose = require('mongoose');

let pendingConnection = null;

/**
 * Connect to MongoDB Atlas or the configured MongoDB URI.
 * Reuses an existing connection and prevents duplicate
 * simultaneous connection attempts.
 */
async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is not defined in environment variables.');
  }

  mongoose.set('strictQuery', true);

  // Reuse an already established connection.
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Reuse an ongoing connection attempt.
  if (pendingConnection) {
    return pendingConnection;
  }

  pendingConnection = mongoose
    .connect(mongoUri, {
      autoIndex: true,
    })
    .then((conn) => {
      if (process.env.NODE_ENV !== 'test') {
        console.log(`MongoDB connected: ${conn.connection.host}`);
      }

      return conn;
    })
    .finally(() => {
      pendingConnection = null;
    });

  return pendingConnection;
}

module.exports = connectDB;
