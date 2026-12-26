import mongoose from 'mongoose';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Connects to MongoDB with bounded exponential backoff retries and a 20s server selection timeout.
 * Throws on exhaustion so the caller can perform a controlled shutdown.
 */
export const connectDB = async ({
  maxAttempts = 3,
  baseDelayMs = 1000,
  connectFn = mongoose.connect.bind(mongoose),
} = {}) => {
  const uri = process.env.MONGODB_URI || '';
  const hasDbInUri = /mongodb(\+srv)?:\/\/[^/]+\/[^?]+/.test(uri);
  const options = {
    ...(hasDbInUri ? {} : { dbName: process.env.MONGODB_DB_NAME || 'ai_codebase_assistant' }),
    serverSelectionTimeoutMS: 20000,
    socketTimeoutMS: 45000,
  };

  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      console.log(`[DB] Connecting to MongoDB (attempt ${attempt}/${maxAttempts})...`);
      const conn = await connectFn(uri, options);
      console.log(`[DB] Connected: ${conn.connection.host} (db: ${conn.connection.name})`);
      return conn;
    } catch (error) {
      lastError = error;
      console.error(`[DB] Connection attempt ${attempt}/${maxAttempts} failed: ${error.message}`);
      if (attempt < maxAttempts) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        await sleep(delayMs);
      }
    }
  }

  throw lastError;
};

export const closeDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};
