const { EventEmitter } = require("node:events");

jest.mock("redis", () => ({ createClient: jest.fn() }));
jest.mock("../../utils/logger", () => ({
  info: jest.fn(),
  error: jest.fn(),
}));

const loadRedis = (mutateConfig) => {
  jest.resetModules();
  const config = require("../../config");
  if (mutateConfig) mutateConfig(config);

  const redis = require("redis");
  const logger = require("../../utils/logger");
  const redisModule = require("../../config/redis");

  return { ...redisModule, config, createClient: redis.createClient, logger };
};

describe("Redis connection", () => {
  const originalRedisUrl = process.env.REDIS_URL;

  afterEach(() => {
    process.env.REDIS_URL = originalRedisUrl;
  });

  it("does not connect when cache.enabled is false", async () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    const { connectRedis, createClient, logger } = loadRedis((config) => {
      config.cache.enabled = false;
    });

    const client = await connectRedis();

    expect(client).toBeNull();
    expect(createClient).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      "Redis cache disabled (cache.enabled=false)",
    );
  });

  it("does not connect when REDIS_URL is missing", async () => {
    delete process.env.REDIS_URL;
    const { connectRedis, createClient, logger } = loadRedis();

    const client = await connectRedis();

    expect(client).toBeNull();
    expect(createClient).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      "Redis cache disabled (REDIS_URL not set)",
    );
  });

  it("handles an invalid Redis URL", async () => {
    process.env.REDIS_URL = "not-a-url";
    const { connectRedis, createClient, logger } = loadRedis();
    createClient.mockImplementationOnce(() => {
      throw new Error("invalid url");
    });

    const client = await connectRedis();

    expect(client).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(
      "Redis cache disabled (invalid REDIS_URL): invalid url",
    );
  });

  it("connects and exposes the client after the ready event", async () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    const { connectRedis, createClient, getRedisClient, logger } = loadRedis();
    const client = new EventEmitter();
    client.connect = jest.fn(async () => client.emit("ready"));
    createClient.mockReturnValueOnce(client);

    await connectRedis();

    expect(client.connect).toHaveBeenCalled();
    expect(getRedisClient()).toBe(client);
    expect(logger.info).toHaveBeenCalledWith("Redis connected successfully");

    client.emit("end");
    expect(getRedisClient()).toBeNull();
  });

  it("logs a connection failure once and stays disconnected", async () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    const { connectRedis, createClient, getRedisClient, logger } = loadRedis();
    const client = new EventEmitter();
    client.connect = jest.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    createClient.mockReturnValueOnce(client);

    await connectRedis();

    expect(getRedisClient()).toBeNull();
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error.mock.calls[0][0]).toContain("Redis unavailable");
  });

  it("logs repeated error events only once", async () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    const { connectRedis, createClient, logger } = loadRedis();
    const client = new EventEmitter();
    client.connect = jest.fn().mockResolvedValue();
    createClient.mockReturnValueOnce(client);

    await connectRedis();
    client.emit("error", { code: "ECONNREFUSED" });
    client.emit("error", { code: "ECONNREFUSED" });

    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error.mock.calls[0][0]).toContain("ECONNREFUSED");
  });

  it("describes aggregate errors from the Redis client", async () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    const { connectRedis, createClient, logger } = loadRedis();
    const client = new EventEmitter();
    client.connect = jest.fn().mockRejectedValue({
      errors: [{ code: "ECONNREFUSED" }, { name: "AggregateError" }],
    });
    createClient.mockReturnValueOnce(client);

    await connectRedis();

    expect(logger.error.mock.calls[0][0]).toContain(
      "ECONNREFUSED, AggregateError",
    );
  });

  it("describes errors without a code or message by name", async () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    const { connectRedis, createClient, logger } = loadRedis();
    const client = new EventEmitter();
    client.connect = jest.fn().mockRejectedValue({ name: "CustomError" });
    createClient.mockReturnValueOnce(client);

    await connectRedis();

    expect(logger.error.mock.calls[0][0]).toContain("CustomError");
  });

  it("describes unknown connection errors", async () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    const { connectRedis, createClient, logger } = loadRedis();
    const client = new EventEmitter();
    client.connect = jest.fn().mockRejectedValue(null);
    createClient.mockReturnValueOnce(client);

    await connectRedis();

    expect(logger.error.mock.calls[0][0]).toContain("unknown error");
  });
});
