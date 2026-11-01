describe("logger", () => {
  let writeSpy;

  beforeEach(() => {
    writeSpy = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
  });

  afterEach(() => {
    writeSpy.mockRestore();
    jest.unmock("fs");
    jest.unmock("../../config");
    jest.resetModules();
  });

  const loadLogger = () => {
    jest.resetModules();
    jest.doMock("../../config", () => ({ logging: { file: null } }));
    return require("../../utils/logger");
  };

  it("writes info messages to stdout with a timestamp and level", () => {
    const logger = loadLogger();

    logger.info("server started", { port: 3000 });

    const output = writeSpy.mock.calls[0][0];
    expect(output).toMatch(/^\[\d{4}-\d{2}-\d{2}T/);
    expect(output).toContain("INFO server started");
    expect(output).toContain('{"port":3000}');
  });

  it("formats Error objects with their stack", () => {
    const logger = loadLogger();
    const error = new Error("boom");

    logger.error(error);

    const output = writeSpy.mock.calls[0][0];
    expect(output).toContain("ERROR");
    expect(output).toContain("Error: boom");
  });

  it("does not create a file stream when logging.file is unset", () => {
    const logger = loadLogger();

    expect(logger.fileStream).toBeNull();
  });

  it("does not open a log file on Vercel", () => {
    const originalVercel = process.env.VERCEL;
    process.env.VERCEL = "1";

    try {
      jest.resetModules();
      jest.doMock("../../config", () => ({ logging: { file: "logs/app.log" } }));

      const logger = require("../../utils/logger");

      expect(logger.fileStream).toBeNull();
    } finally {
      if (originalVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = originalVercel;
      }
    }
  });

  it("falls back to stdout when the log file cannot be created", () => {
    const stderrSpy = jest
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);

    try {
      jest.isolateModules(() => {
        jest.doMock("fs", () => ({
          ...jest.requireActual("fs"),
          mkdirSync: jest.fn(() => {
            throw new Error("EROFS: read-only file system");
          }),
        }));
        jest.doMock("../../config", () => ({
          logging: { file: "logs/app.log" },
        }));

        const logger = require("../../utils/logger");

        expect(logger.fileStream).toBeNull();
        expect(stderrSpy).toHaveBeenCalledWith(
          expect.stringContaining("read-only file system"),
        );
      });
    } finally {
      stderrSpy.mockRestore();
    }
  });
});
