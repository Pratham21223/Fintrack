const { getRedisClient } = require("../config/redis");
const config = require("../config");
const logger = require("./logger");

const DEFAULT_TTL = config.cache.ttlSeconds;

const DASHBOARD_CACHE_KEYS = {
  summary: "dashboard:summary",
  categoryBreakdown: "dashboard:category-breakdown",
  monthlyTrend: "dashboard:monthly-trend",
  recent: "dashboard:recent",
};

const getCache = async (key) => {
  if (!config.cache.enabled) return null;

  const client = getRedisClient();
  if (!client) return null;

  try {
    const value = await client.get(key);
    return value === null ? null : JSON.parse(value);
  } catch (err) {
    logger.error(`Redis GET failed for "${key}":`, err.message);
    return null;
  }
};

const setCache = async (key, value, ttl = DEFAULT_TTL) => {
  if (!config.cache.enabled) return;

  const client = getRedisClient();
  if (!client) return;

  try {
    await client.set(key, JSON.stringify(value), { EX: ttl });
  } catch (err) {
    logger.error(`Redis SET failed for "${key}":`, err.message);
  }
};

const getOrSet = async (key, fetchFn, ttl = DEFAULT_TTL) => {
  if (!config.cache.enabled) return fetchFn();

  const cached = await getCache(key);
  if (cached !== null) return cached;

  const value = await fetchFn();
  await setCache(key, value, ttl);
  return value;
};

const deleteCache = async (...keys) => {
  if (!config.cache.enabled) return;

  const client = getRedisClient();
  if (!client) return;

  try {
    await client.del(keys);
  } catch (err) {
    logger.error("Redis DEL failed:", err.message);
  }
};

const invalidateDashboardCache = () =>
  deleteCache(...Object.values(DASHBOARD_CACHE_KEYS));

module.exports = {
  DASHBOARD_CACHE_KEYS,
  getCache,
  setCache,
  getOrSet,
  deleteCache,
  invalidateDashboardCache,
};
