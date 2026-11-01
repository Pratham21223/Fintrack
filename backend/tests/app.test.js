jest.mock("../config/db", () => jest.fn());
jest.mock("../config/redis", () => ({ connectRedis: jest.fn() }));
jest.mock("../utils/logger", () => ({
  info: jest.fn(),
  error: jest.fn(),
  fileStream: null,
}));
jest.mock("morgan", () => jest.fn(() => (_req, _res, next) => next()));

const request = require("supertest");
const connectDB = require("../config/db");
const app = require("../index");

describe("app", () => {
  it("does not connect to MongoDB when imported by a test", () => {
    expect(connectDB).not.toHaveBeenCalled();
  });

  it("trusts the first proxy hop for client IPs", () => {
    expect(app.get("trust proxy")).toBe(1);
  });

  it("responds to the Docker health probe", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("responds to the API health alias", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns a JSON 404 for unknown API routes", async () => {
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Route not found",
    });
  });
});
