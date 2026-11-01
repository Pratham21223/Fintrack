const mockSummary = jest.fn((_req, res) =>
  res.json({ success: true, route: "summary" }),
);
const mockBreakdown = jest.fn((_req, res) =>
  res.json({ success: true, route: "breakdown" }),
);
const mockTrend = jest.fn((_req, res) =>
  res.json({ success: true, route: "trend" }),
);
const mockRecent = jest.fn((_req, res) =>
  res.json({ success: true, route: "recent" }),
);

jest.mock("../../controllers/dashboardController", () => ({
  getSummary: mockSummary,
  getCategoryBreakdown: mockBreakdown,
  getMonthlyTrend: mockTrend,
  getRecentTransactions: mockRecent,
}));
jest.mock("../../middlewares/authMiddleware", () => ({
  verifyToken: (req, _res, next) => {
    req.user = {
      userId: "user-1",
      role: req.headers["x-test-role"] || "analyst",
    };
    next();
  },
}));

const express = require("express");
const request = require("supertest");
const dashboardRouter = require("../../routes/dashboardRoute");

const app = express();
app.use("/api/dashboard", dashboardRouter);

describe("dashboard routes", () => {
  it("forbids viewers", async () => {
    const response = await request(app)
      .get("/api/dashboard/summary")
      .set("x-test-role", "viewer");

    expect(response.status).toBe(403);
    expect(mockSummary).not.toHaveBeenCalled();
  });

  it.each([
    ["analyst", "/api/dashboard/summary", mockSummary],
    ["analyst", "/api/dashboard/category-breakdown", mockBreakdown],
    ["analyst", "/api/dashboard/monthly-trend", mockTrend],
    ["admin", "/api/dashboard/recent", mockRecent],
  ])("allows %s to GET %s", async (role, path, handler) => {
    const response = await request(app)
      .get(path)
      .set("x-test-role", role);

    expect(response.status).toBe(200);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
