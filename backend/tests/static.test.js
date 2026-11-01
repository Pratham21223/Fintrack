const fs = require("fs");
const os = require("os");
const path = require("path");

jest.mock("../config/db", () => jest.fn());
jest.mock("../config/redis", () => ({ connectRedis: jest.fn() }));
jest.mock("../utils/logger", () => ({
  info: jest.fn(),
  error: jest.fn(),
  fileStream: null,
}));
jest.mock("morgan", () => jest.fn(() => (_req, _res, next) => next()));

const request = require("supertest");

describe("bundled frontend", () => {
  let app;
  let publicDir;

  beforeAll(() => {
    publicDir = fs.mkdtempSync(path.join(os.tmpdir(), "fintrack-public-"));
    fs.mkdirSync(path.join(publicDir, "docs"), { recursive: true });
    fs.writeFileSync(path.join(publicDir, "index.html"), "<h1>app shell</h1>");
    fs.writeFileSync(
      path.join(publicDir, "docs", "index.html"),
      "<h1>docs shell</h1>",
    );
    process.env.PUBLIC_DIR = publicDir;
    app = require("../index");
  });

  afterAll(() => {
    delete process.env.PUBLIC_DIR;
    fs.rmSync(publicDir, { recursive: true, force: true });
  });

  it("serves the SPA shell for client-side routes", async () => {
    const response = await request(app).get("/transactions");

    expect(response.status).toBe(200);
    expect(response.text).toContain("app shell");
  });

  it("serves the docs shell under /docs", async () => {
    const response = await request(app).get("/docs/quick-start");

    expect(response.status).toBe(200);
    expect(response.text).toContain("docs shell");
  });

  it("keeps unknown API routes as JSON", async () => {
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Route not found",
    });
  });
});
