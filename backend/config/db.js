const mongoose = require("mongoose");
const logger = require("../utils/logger");

/**
 * Connect to MongoDB.
 *
 * The long-running server exits on a failed connection so Docker can restart
 * it. Serverless environments must not call process.exit(), so they pass
 * `exitOnError: false` and handle the rejected promise instead.
 */
const connectDB = async ({ exitOnError = true } = {}) => {
  try {
    if (!process.env.MONGO_URL) {
      throw new Error("MONGO_URL is not set");
    }

    await mongoose.connect(process.env.MONGO_URL);
    logger.info("MongoDB connected successfully");
    return mongoose.connection;
  } catch (err) {
    logger.error("MongoDB connection failed with error:", err.message);
    if (exitOnError) {
      process.exit(1);
      return null;
    }
    throw err;
  }
};

module.exports = connectDB;
