import mongoose from 'mongoose';

/**
 * Connects once to MongoDB Atlas using MONGODB_URI from server/.env.
 * Uses Mongoose's default connection pool settings (appropriate for a small
 * local/dev Express backend) with a 10-second serverSelectionTimeoutMS so
 * connection errors fail fast with a clear message instead of hanging.
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is missing in server/.env.');
  }

  if (uri.includes('PASTE_PASSWORD_HERE')) {
    throw new Error(
      'You still have PASTE_PASSWORD_HERE in server/.env. Replace it with your Atlas password and save the file.'
    );
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Fail fast (10s) on network/IP-allowlist issues during local development
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
