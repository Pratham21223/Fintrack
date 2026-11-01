jest.mock("mongoose", () => ({ connect: jest.fn(), connection: {} }));
jest.mock("../../utils/logger", () => ({
  info: jest.fn(),
  error: jest.fn(),
}));

const mongoose = require("mongoose");
const logger = require("../../utils/logger");
const connectDB = require("../../config/db");

describe("connectDB", () => {
  beforeEach(() => {
    process.env.MONGO_URL = "mongodb://test-db/fintech";
    jest.spyOn(process, "exit").mockImplementation(() => {});
  });

  it("connects to MongoDB and logs success", async () => {
    mongoose.connect.mockResolvedValueOnce();

    await connectDB();

    expect(mongoose.connect).toHaveBeenCalledWith("mongodb://test-db/fintech");
    expect(logger.info).toHaveBeenCalledWith("MongoDB connected successfully");
  });

  it("logs the failure and exits when the connection fails", async () => {
    mongoose.connect.mockRejectedValueOnce(new Error("connection refused"));

    await connectDB();

    expect(logger.error).toHaveBeenCalledWith(
      "MongoDB connection failed with error:",
      "connection refused",
    );
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it("rejects instead of exiting when exitOnError is false", async () => {
    mongoose.connect.mockRejectedValueOnce(new Error("connection refused"));

    await expect(connectDB({ exitOnError: false })).rejects.toThrow(
      "connection refused",
    );

    expect(process.exit).not.toHaveBeenCalled();
  });

  it("rejects when MONGO_URL is missing", async () => {
    delete process.env.MONGO_URL;

    await expect(connectDB({ exitOnError: false })).rejects.toThrow(
      "MONGO_URL is not set",
    );

    expect(mongoose.connect).not.toHaveBeenCalled();
  });
});
