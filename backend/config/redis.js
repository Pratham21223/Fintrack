const { createClient } = require("redis");
const config = require("./index");
const logger = require("../utils/logger");

let client = null;
let connected = false;
let errorLogged = false;

const describeError = (err) => {
  if (!err) return "unknown error";
  if (err.code) return err.code;
  if (err.message) return err.message;
  if (Array.isArray(err.errors) && err.errors.length) {
    return err.errors.map((e) => e.code || e.message || e.name).join(", ");
  }
  return err.name || String(err);
};

const connectRedis = async () => {
  if (!config.cache.enabled) {
    logger.info("Redis cache disabled (cache.enabled=false)");
    return null;
  }

  if (!process.env.REDIS_URL) {
    logger.info("Redis cache disabled (REDIS_URL not set)");
    return null;
  }

  try {
    client = createClient({ url: process.env.REDIS_URL });
  } catch (err) {
    logger.error(`Redis cache disabled (invalid REDIS_URL): ${describeError(err)}`);
    return null;
  }

  client.on("ready", () => {
    connected = true;
    errorLogged = false;
    logger.info("Redis connected successfully");
  });
  client.on("end", () => {
    connected = false;
  });
  client.on("error", (err) => {
    connected = false;
    if (errorLogged) return;
    errorLogged = true;
    logger.error(
      `Redis unavailable (${describeError(err)}); dashboard caching disabled until it reconnects`,
    );
  });

  try {
    await client.connect();
  } catch (err) {
    connected = false;
    if (!errorLogged) {
      errorLogged = true;
      logger.error(
        `Redis unavailable (${describeError(err)}); dashboard caching disabled until it reconnects`,
      );
    }
  }

  return client;
};

const getRedisClient = () => (connected ? client : null);

module.exports = { connectRedis, getRedisClient };
