jest.mock("../../models/transactionModel", () => ({
  aggregate: jest.fn(),
  find: jest.fn(),
}));
jest.mock("../../utils/cache", () => ({
  DASHBOARD_CACHE_KEYS: {
    summary: "dashboard:summary",
    categoryBreakdown: "dashboard:category-breakdown",
    monthlyTrend: "dashboard:monthly-trend",
    recent: "dashboard:recent",
  },
  getOrSet: jest.fn(),
}));

const Transaction = require("../../models/transactionModel");
const { DASHBOARD_CACHE_KEYS, getOrSet } = require("../../utils/cache");
const {
  getSummary,
  getCategoryBreakdown,
  getMonthlyTrend,
  getRecentTransactions,
} = require("../../controllers/dashboardController");
const { createReq, createRes, createNext } = require("../helpers/mocks");

const createFindChain = (result) => {
  const chain = {
    sort: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    populate: jest.fn().mockResolvedValue(result),
  };
  return chain;
};

describe("dashboard controller", () => {
  beforeEach(() => {
    getOrSet.mockImplementation((_key, fetchFn) => fetchFn());
  });

  it("returns the financial summary and uses the summary cache key", async () => {
    Transaction.aggregate.mockResolvedValue([
      { _id: "income", total: 500 },
      { _id: "expense", total: 200 },
    ]);
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await getSummary(req, res, next);

    expect(getOrSet).toHaveBeenCalledWith(
      DASHBOARD_CACHE_KEYS.summary,
      expect.any(Function),
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { totalIncome: 500, totalExpenses: 200, netBalance: 300 },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("returns a category breakdown", async () => {
    const breakdown = [{ _id: { category: "food" }, total: 50, count: 2 }];
    Transaction.aggregate.mockResolvedValue(breakdown);
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await getCategoryBreakdown(req, res, next);

    expect(getOrSet).toHaveBeenCalledWith(
      DASHBOARD_CACHE_KEYS.categoryBreakdown,
      expect.any(Function),
    );
    expect(res.json).toHaveBeenCalledWith({ success: true, data: breakdown });
  });

  it("returns the monthly trend", async () => {
    const trend = [{ _id: { year: 2026, month: 1 }, total: 100 }];
    Transaction.aggregate.mockResolvedValue(trend);
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await getMonthlyTrend(req, res, next);

    expect(getOrSet).toHaveBeenCalledWith(
      DASHBOARD_CACHE_KEYS.monthlyTrend,
      expect.any(Function),
    );
    expect(res.json).toHaveBeenCalledWith({ success: true, data: trend });
  });

  it("returns the five most recent transactions", async () => {
    const recent = [{ _id: "tx-1" }];
    const chain = createFindChain(recent);
    Transaction.find.mockReturnValue(chain);
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await getRecentTransactions(req, res, next);

    expect(Transaction.find).toHaveBeenCalledWith({ isDeleted: false });
    expect(chain.sort).toHaveBeenCalledWith({ date: -1 });
    expect(chain.limit).toHaveBeenCalledWith(5);
    expect(chain.populate).toHaveBeenCalledWith("createdBy", "name email");
    expect(res.json).toHaveBeenCalledWith({ success: true, data: recent });
  });

  it("passes aggregation errors to next", async () => {
    const error = new Error("aggregation failed");
    Transaction.aggregate.mockRejectedValue(error);
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await getSummary(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.json).not.toHaveBeenCalled();
  });

  it("passes category breakdown errors to next", async () => {
    const error = new Error("breakdown failed");
    Transaction.aggregate.mockRejectedValue(error);
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await getCategoryBreakdown(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.json).not.toHaveBeenCalled();
  });

  it("passes monthly trend errors to next", async () => {
    const error = new Error("trend failed");
    Transaction.aggregate.mockRejectedValue(error);
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await getMonthlyTrend(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.json).not.toHaveBeenCalled();
  });

  it("passes recent transaction errors to next", async () => {
    const error = new Error("recent failed");
    const chain = createFindChain([]);
    chain.populate.mockRejectedValue(error);
    Transaction.find.mockReturnValue(chain);
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await getRecentTransactions(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.json).not.toHaveBeenCalled();
  });
});
