const Transaction = require("../../models/transactionModel");

const validTransaction = () => ({
  amount: 100,
  type: "income",
  category: "salary",
  createdBy: "507f1f77bcf86cd799439011",
});

describe("Transaction model", () => {
  it("accepts a valid transaction and applies defaults", () => {
    const transaction = new Transaction(validTransaction());

    expect(transaction.validateSync()).toBeUndefined();
    expect(transaction.description).toBe("");
    expect(transaction.isDeleted).toBe(false);
    expect(transaction.date).toBeInstanceOf(Date);
  });

  it("requires amount, type, category, and createdBy", () => {
    const transaction = new Transaction({});
    const error = transaction.validateSync();

    expect(error.errors.amount).toBeDefined();
    expect(error.errors.type).toBeDefined();
    expect(error.errors.category).toBeDefined();
    expect(error.errors.createdBy).toBeDefined();
  });

  it("rejects amounts below the minimum", () => {
    const transaction = new Transaction({
      ...validTransaction(),
      amount: 0,
    });

    expect(transaction.validateSync().errors.amount).toBeDefined();
  });

  it("rejects invalid transaction types", () => {
    const transaction = new Transaction({
      ...validTransaction(),
      type: "transfer",
    });

    expect(transaction.validateSync().errors.type).toBeDefined();
  });

  it("defines indexes for filtering and soft deletes", () => {
    const indexes = Transaction.schema.indexes();

    expect(indexes).toEqual(
      expect.arrayContaining([
        [{ type: 1, category: 1, date: -1 }, {}],
        [{ isDeleted: 1 }, {}],
      ]),
    );
  });
});
