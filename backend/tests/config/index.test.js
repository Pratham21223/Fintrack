describe("YAML config loader", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
    jest.unmock("fs");
    jest.resetModules();
  });

  it("loads the default configuration", () => {
    process.env.NODE_ENV = "development";
    jest.resetModules();

    const config = require("../../config");

    expect(config.server.port).toBe(3000);
    expect(config.logging.format).toBe("dev");
    expect(config.logging.file).toBe("logs/app.log");
    expect(config.logging.fileFormat).toBe("combined");
    expect(config.cache.enabled).toBe(true);
    expect(config.cache.ttlSeconds).toBe(60);
    expect(config.jwt.expiresIn).toBe("7d");
    expect(config.rateLimit).toEqual({ windowMs: 900000, max: 100 });
  });

  it("merges environment-specific overrides", () => {
    process.env.NODE_ENV = "production";
    jest.resetModules();

    const config = require("../../config");

    expect(config.logging.format).toBe("combined");
    expect(config.server.port).toBe(3000);
    expect(config.cache.ttlSeconds).toBe(60);
  });

  it("falls back to defaults when the environment file is missing", () => {
    process.env.NODE_ENV = "test";
    jest.resetModules();

    const config = require("../../config");

    expect(config.logging.format).toBe("dev");
    expect(config.server.port).toBe(3000);
  });

  it("uses built-in defaults when the YAML files are not bundled", () => {
    process.env.NODE_ENV = "production";

    jest.isolateModules(() => {
      jest.doMock("fs", () => ({
        ...jest.requireActual("fs"),
        existsSync: jest.fn(() => false),
      }));

      const config = require("../../config");

      expect(config).toEqual({
        server: { port: 3000 },
        logging: {
          format: "dev",
          file: "logs/app.log",
          fileFormat: "combined",
        },
        cache: { enabled: true, ttlSeconds: 60 },
        jwt: { expiresIn: "7d" },
        rateLimit: { windowMs: 900000, max: 100 },
      });
    });
  });
});
