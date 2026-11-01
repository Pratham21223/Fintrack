jest.mock("../../config/redis", () => ({ getRedisClient: jest.fn() }));
jest.mock("../../utils/logger", () => ({
  info: jest.fn(),
  error: jest.fn(),
}));

const { getRedisClient } = require("../../config/redis");
const config = require("../../config");
const logger = require("../../utils/logger");
const {
  DASHBOARD_CACHE_KEYS,
  getCache,
  setCache,
  getOrSet,
  deleteCache,
  invalidateDashboardCache,
} = require("../../utils/cache");

const createClient = () => ({
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
});

describe("cache utility", () => {
  let client;

  beforeEach(() => {
    config.cache.enabled = true;
    client = createClient();
    getRedisClient.mockReturnValue(client);
  });

  afterEach(() => {
    config.cache.enabled = true;
  });

  describe("getCache", () => {
    it("returns null when caching is disabled", async () => {
      config.cache.enabled = false;

      await expect(getCache("key")).resolves.toBeNull();
      expect(getRedisClient).not.toHaveBeenCalled();
    });

    it("returns null when Redis is unavailable", async () => {
      getRedisClient.mockReturnValue(null);

      await expect(getCache("key")).resolves.toBeNull();
    });

    it("parses cached JSON", async () => {
      client.get.mockResolvedValue(JSON.stringify({ value: 1 }));

      await expect(getCache("key")).resolves.toEqual({ value: 1 });
      expect(client.get).toHaveBeenCalledWith("key");
    });

    it("returns null when the key is missing", async () => {
      client.get.mockResolvedValue(null);

      await expect(getCache("key")).resolves.toBeNull();
    });

    it("returns null and logs when the cached value is invalid JSON", async () => {
      client.get.mockResolvedValue("{invalid");

      await expect(getCache("key")).resolves.toBeNull();
      expect(logger.error).toHaveBeenCalledWith(
        'Redis GET failed for "key":',
        expect.any(String),
      );
    });
  });

  describe("setCache", () => {
    it("does nothing when caching is disabled", async () => {
      config.cache.enabled = false;

      await setCache("key", { value: 1 });

      expect(client.set).not.toHaveBeenCalled();
    });

    it("does nothing when Redis is unavailable", async () => {
      getRedisClient.mockReturnValue(null);

      await setCache("key", { value: 1 });

      expect(client.set).not.toHaveBeenCalled();
    });

    it("stores JSON with the default TTL", async () => {
      await setCache("key", { value: 1 });

      expect(client.set).toHaveBeenCalledWith("key", '{"value":1}', {
        EX: 60,
      });
    });

    it("stores JSON with a custom TTL", async () => {
      await setCache("key", { value: 1 }, 5);

      expect(client.set).toHaveBeenCalledWith("key", '{"value":1}', { EX: 5 });
    });

    it("logs write failures", async () => {
      client.set.mockRejectedValue(new Error("write failed"));

      await setCache("key", { value: 1 });

      expect(logger.error).toHaveBeenCalledWith(
        'Redis SET failed for "key":',
        "write failed",
      );
    });
  });

  describe("getOrSet", () => {
    it("returns a cached value without calling the fetcher", async () => {
      client.get.mockResolvedValue(JSON.stringify({ cached: true }));
      const fetchFn = jest.fn();

      await expect(getOrSet("key", fetchFn)).resolves.toEqual({ cached: true });
      expect(fetchFn).not.toHaveBeenCalled();
    });

    it("fetches and stores the value on a cache miss", async () => {
      client.get.mockResolvedValue(null);
      const fetchFn = jest.fn().mockResolvedValue({ fresh: true });

      await expect(getOrSet("key", fetchFn)).resolves.toEqual({ fresh: true });
      expect(fetchFn).toHaveBeenCalledTimes(1);
      expect(client.set).toHaveBeenCalledWith("key", '{"fresh":true}', {
        EX: 60,
      });
    });

    it("bypasses Redis when caching is disabled", async () => {
      config.cache.enabled = false;
      const fetchFn = jest.fn().mockResolvedValue({ fresh: true });

      await expect(getOrSet("key", fetchFn)).resolves.toEqual({ fresh: true });
      expect(fetchFn).toHaveBeenCalledTimes(1);
      expect(client.get).not.toHaveBeenCalled();
      expect(client.set).not.toHaveBeenCalled();
    });
  });

  describe("deleteCache", () => {
    it("does nothing when caching is disabled", async () => {
      config.cache.enabled = false;

      await deleteCache("a", "b");

      expect(client.del).not.toHaveBeenCalled();
    });

    it("does nothing when Redis is unavailable", async () => {
      getRedisClient.mockReturnValue(null);

      await deleteCache("a", "b");

      expect(client.del).not.toHaveBeenCalled();
    });

    it("deletes the provided keys", async () => {
      await deleteCache("a", "b");

      expect(client.del).toHaveBeenCalledWith(["a", "b"]);
    });

    it("logs delete failures", async () => {
      client.del.mockRejectedValue(new Error("delete failed"));

      await deleteCache("a");

      expect(logger.error).toHaveBeenCalledWith(
        "Redis DEL failed:",
        "delete failed",
      );
    });
  });

  it("invalidates every dashboard cache key", async () => {
    await invalidateDashboardCache();

    expect(client.del).toHaveBeenCalledWith([
      DASHBOARD_CACHE_KEYS.summary,
      DASHBOARD_CACHE_KEYS.categoryBreakdown,
      DASHBOARD_CACHE_KEYS.monthlyTrend,
      DASHBOARD_CACHE_KEYS.recent,
    ]);
  });
});
