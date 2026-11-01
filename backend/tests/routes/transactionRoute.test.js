const mockCreate = jest.fn((_req, res) =>
  res.status(201).json({ success: true, route: "create" }),
);
const mockList = jest.fn((_req, res) =>
  res.json({ success: true, route: "list" }),
);
const mockGetById = jest.fn((_req, res) =>
  res.json({ success: true, route: "get" }),
);
const mockUpdate = jest.fn((_req, res) =>
  res.json({ success: true, route: "update" }),
);
const mockDelete = jest.fn((_req, res) =>
  res.json({ success: true, route: "delete" }),
);

jest.mock("../../controllers/transactionController", () => ({
  createTransaction: mockCreate,
  getTransactions: mockList,
  getTransactionById: mockGetById,
  updateTransaction: mockUpdate,
  deleteTransaction: mockDelete,
}));
jest.mock("../../middlewares/authMiddleware", () => ({
  verifyToken: (req, _res, next) => {
    req.user = {
      userId: "user-1",
      role: req.headers["x-test-role"] || "admin",
    };
    next();
  },
}));

const express = require("express");
const request = require("supertest");
const transactionRouter = require("../../routes/transactionRoute");

const app = express();
app.use(express.json());
app.use("/api/transactions", transactionRouter);

const validTransaction = {
  amount: 100,
  type: "income",
  category: "salary",
  description: "pay",
  date: "2026-01-01",
};

describe("transaction routes", () => {
  it("allows any authenticated user to list transactions", async () => {
    const response = await request(app)
      .get("/api/transactions?page=1&limit=10")
      .set("x-test-role", "viewer");

    expect(response.status).toBe(200);
    expect(mockList).toHaveBeenCalledTimes(1);
  });

  it("allows any authenticated user to view a transaction", async () => {
    const response = await request(app)
      .get("/api/transactions/tx-1")
      .set("x-test-role", "viewer");

    expect(response.status).toBe(200);
    expect(mockGetById).toHaveBeenCalledTimes(1);
  });

  it("forbids non-admin users from creating transactions", async () => {
    const response = await request(app)
      .post("/api/transactions")
      .set("x-test-role", "analyst")
      .send(validTransaction);

    expect(response.status).toBe(403);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects non-positive amounts", async () => {
    const response = await request(app)
      .post("/api/transactions")
      .send({ ...validTransaction, amount: 0 });

    expect(response.status).toBe(422);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        { field: "amount", message: "Amount must be greater than 0" },
      ]),
    );
  });

  it("rejects invalid transaction types", async () => {
    const response = await request(app)
      .post("/api/transactions")
      .send({ ...validTransaction, type: "transfer" });

    expect(response.status).toBe(422);
  });

  it("rejects invalid dates", async () => {
    const response = await request(app)
      .post("/api/transactions")
      .send({ ...validTransaction, date: "not-a-date" });

    expect(response.status).toBe(422);
  });

  it("creates a valid transaction as admin", async () => {
    const response = await request(app)
      .post("/api/transactions")
      .send(validTransaction);

    expect(response.status).toBe(201);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it("validates updates", async () => {
    const response = await request(app)
      .put("/api/transactions/tx-1")
      .send({ type: "transfer" });

    expect(response.status).toBe(422);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("updates a valid transaction as admin", async () => {
    const response = await request(app)
      .put("/api/transactions/tx-1")
      .send({ amount: 50 });

    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it("deletes a transaction as admin", async () => {
    const response = await request(app).delete("/api/transactions/tx-1");

    expect(response.status).toBe(200);
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });
});
