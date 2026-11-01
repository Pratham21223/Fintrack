jest.mock("../../models/transactionModel", () => ({
  create: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));
jest.mock("../../utils/cache", () => ({
  invalidateDashboardCache: jest.fn().mockResolvedValue(),
}));

const Transaction = require("../../models/transactionModel");
const { invalidateDashboardCache } = require("../../utils/cache");
const {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
} = require("../../controllers/transactionController");
const { createReq, createRes, createNext } = require("../helpers/mocks");

const createListChain = (result) => {
  const chain = {
    sort: jest.fn(() => chain),
    skip: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    populate: jest.fn().mockResolvedValue(result),
  };
  return chain;
};

describe("transaction controller", () => {
  describe("createTransaction", () => {
    it("creates a transaction and invalidates dashboard caches", async () => {
      const transaction = { _id: "tx-1", amount: 100 };
      Transaction.create.mockResolvedValue(transaction);
      const req = createReq({
        body: {
          amount: 100,
          type: "income",
          category: "salary",
          description: "pay",
          date: "2026-01-01",
        },
        user: { userId: "user-1" },
      });
      const res = createRes();
      const next = createNext();

      await createTransaction(req, res, next);

      expect(Transaction.create).toHaveBeenCalledWith({
        amount: 100,
        type: "income",
        category: "salary",
        description: "pay",
        date: "2026-01-01",
        createdBy: "user-1",
      });
      expect(invalidateDashboardCache).toHaveBeenCalledTimes(1);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Transaction created",
        data: transaction,
      });
    });

    it("passes creation errors to next", async () => {
      const error = new Error("create failed");
      Transaction.create.mockRejectedValue(error);
      const req = createReq({ body: {}, user: { userId: "user-1" } });
      const res = createRes();
      const next = createNext();

      await createTransaction(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getTransactions", () => {
    it("returns paginated transactions with default filters", async () => {
      const chain = createListChain([{ _id: "tx-1" }]);
      Transaction.find.mockReturnValue(chain);
      Transaction.countDocuments.mockResolvedValue(25);
      const req = createReq({ query: { page: "2", limit: "10" } });
      const res = createRes();
      const next = createNext();

      await getTransactions(req, res, next);

      expect(Transaction.find).toHaveBeenCalledWith({ isDeleted: false });
      expect(chain.sort).toHaveBeenCalledWith("-date");
      expect(chain.skip).toHaveBeenCalledWith(10);
      expect(chain.limit).toHaveBeenCalledWith(10);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: [{ _id: "tx-1" }],
        pagination: { total: 25, page: 2, limit: 10, totalPages: 3 },
      });
    });

    it("builds filters from query parameters", async () => {
      const chain = createListChain([]);
      Transaction.find.mockReturnValue(chain);
      Transaction.countDocuments.mockResolvedValue(0);
      const req = createReq({
        query: {
          type: "expense",
          category: "food",
          startDate: "2026-01-01",
          endDate: "2026-12-31",
          search: "lunch",
        },
      });
      const res = createRes();
      const next = createNext();

      await getTransactions(req, res, next);

      const filter = Transaction.find.mock.calls[0][0];
      expect(filter.isDeleted).toBe(false);
      expect(filter.type).toBe("expense");
      expect(filter.category).toBeInstanceOf(RegExp);
      expect(filter.category.test("Food")).toBe(true);
      expect(filter.date.$gte).toEqual(new Date("2026-01-01"));
      expect(filter.date.$lte).toEqual(new Date("2026-12-31"));
      expect(filter.$or).toHaveLength(2);
      expect(Transaction.countDocuments).toHaveBeenCalledWith(filter);
    });

    it("passes query errors to next", async () => {
      const error = new Error("query failed");
      Transaction.find.mockImplementation(() => {
        throw error;
      });
      const req = createReq({ query: {} });
      const res = createRes();
      const next = createNext();

      await getTransactions(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getTransactionById", () => {
    it("returns a transaction", async () => {
      const transaction = { _id: "tx-1" };
      Transaction.findOne.mockReturnValue({
        populate: jest.fn().mockResolvedValue(transaction),
      });
      const req = createReq({ params: { id: "tx-1" } });
      const res = createRes();
      const next = createNext();

      await getTransactionById(req, res, next);

      expect(Transaction.findOne).toHaveBeenCalledWith({
        _id: "tx-1",
        isDeleted: false,
      });
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: transaction,
      });
    });

    it("returns 404 when the transaction does not exist", async () => {
      Transaction.findOne.mockReturnValue({
        populate: jest.fn().mockResolvedValue(null),
      });
      const req = createReq({ params: { id: "missing" } });
      const res = createRes();
      const next = createNext();

      await getTransactionById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Transaction not found",
      });
    });

    it("passes lookup errors to next", async () => {
      const error = new Error("lookup failed");
      Transaction.findOne.mockReturnValue({
        populate: jest.fn().mockRejectedValue(error),
      });
      const req = createReq({ params: { id: "tx-1" } });
      const res = createRes();
      const next = createNext();

      await getTransactionById(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("updateTransaction", () => {
    it("updates a transaction and invalidates dashboard caches", async () => {
      const transaction = { _id: "tx-1", amount: 200 };
      Transaction.findOneAndUpdate.mockResolvedValue(transaction);
      const req = createReq({
        params: { id: "tx-1" },
        body: {
          amount: 200,
          type: "expense",
          category: "rent",
          description: "rent",
          date: "2026-02-01",
        },
      });
      const res = createRes();
      const next = createNext();

      await updateTransaction(req, res, next);

      expect(Transaction.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: "tx-1", isDeleted: false },
        {
          amount: 200,
          type: "expense",
          category: "rent",
          description: "rent",
          date: "2026-02-01",
        },
        { new: true, runValidators: true },
      );
      expect(invalidateDashboardCache).toHaveBeenCalledTimes(1);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Transaction updated",
        data: transaction,
      });
    });

    it("returns 404 without invalidating when the transaction is missing", async () => {
      Transaction.findOneAndUpdate.mockResolvedValue(null);
      const req = createReq({ params: { id: "missing" }, body: {} });
      const res = createRes();
      const next = createNext();

      await updateTransaction(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(invalidateDashboardCache).not.toHaveBeenCalled();
    });

    it("passes update errors to next", async () => {
      const error = new Error("update failed");
      Transaction.findOneAndUpdate.mockRejectedValue(error);
      const req = createReq({ params: { id: "tx-1" }, body: {} });
      const res = createRes();
      const next = createNext();

      await updateTransaction(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(invalidateDashboardCache).not.toHaveBeenCalled();
    });
  });

  describe("deleteTransaction", () => {
    it("soft-deletes a transaction and invalidates dashboard caches", async () => {
      Transaction.findOneAndUpdate.mockResolvedValue({ _id: "tx-1" });
      const req = createReq({ params: { id: "tx-1" } });
      const res = createRes();
      const next = createNext();

      await deleteTransaction(req, res, next);

      expect(Transaction.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: "tx-1", isDeleted: false },
        { isDeleted: true },
        { new: true },
      );
      expect(invalidateDashboardCache).toHaveBeenCalledTimes(1);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Transaction deleted",
      });
    });

    it("returns 404 without invalidating when the transaction is missing", async () => {
      Transaction.findOneAndUpdate.mockResolvedValue(null);
      const req = createReq({ params: { id: "missing" } });
      const res = createRes();
      const next = createNext();

      await deleteTransaction(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(invalidateDashboardCache).not.toHaveBeenCalled();
    });

    it("passes delete errors to next", async () => {
      const error = new Error("delete failed");
      Transaction.findOneAndUpdate.mockRejectedValue(error);
      const req = createReq({ params: { id: "tx-1" } });
      const res = createRes();
      const next = createNext();

      await deleteTransaction(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(invalidateDashboardCache).not.toHaveBeenCalled();
    });
  });
});
