jest.mock("jsonwebtoken", () => ({ verify: jest.fn() }));
jest.mock("../../models/userModel", () => ({
  User: { findById: jest.fn() },
}));

const jwt = require("jsonwebtoken");
const { User } = require("../../models/userModel");
const { verifyToken } = require("../../middlewares/authMiddleware");
const { createReq, createRes, createNext } = require("../helpers/mocks");

const mockUserLookup = (user) => {
  User.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue(user),
  });
};

describe("verifyToken middleware", () => {
  it("rejects requests without an authorization header", async () => {
    const req = createReq();
    const res = createRes();
    const next = createNext();

    await verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: "No token provided" });
  });

  it("rejects malformed authorization headers", async () => {
    const req = createReq({ headers: { authorization: "Bearer" } });
    const res = createRes();
    const next = createNext();

    await verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invalid authorization header",
    });
  });

  it("rejects invalid or expired tokens", async () => {
    jwt.verify.mockImplementation(() => {
      throw new Error("invalid token");
    });
    const req = createReq({ headers: { authorization: "Bearer bad-token" } });
    const res = createRes();
    const next = createNext();

    await verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invalid or expired token",
    });
  });

  it("rejects tokens for users that no longer exist", async () => {
    jwt.verify.mockReturnValue({ userId: "missing" });
    mockUserLookup(null);
    const req = createReq({ headers: { authorization: "Bearer token" } });
    const res = createRes();
    const next = createNext();

    await verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "User no longer exists",
    });
  });

  it("rejects deactivated users", async () => {
    jwt.verify.mockReturnValue({ userId: "user-1" });
    mockUserLookup({ _id: "user-1", isActive: false, role: "admin" });
    const req = createReq({ headers: { authorization: "Bearer token" } });
    const res = createRes();
    const next = createNext();

    await verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Account is deactivated",
    });
  });

  it("attaches the user to the request and calls next", async () => {
    jwt.verify.mockReturnValue({ userId: "user-1" });
    mockUserLookup({
      _id: "user-1",
      name: "Admin",
      email: "admin@test.com",
      isActive: true,
      role: "admin",
    });
    const req = createReq({ headers: { authorization: "Bearer token" } });
    const res = createRes();
    const next = createNext();

    await verifyToken(req, res, next);

    expect(req.user).toEqual({
      userId: "user-1",
      role: "admin",
      profile: {
        _id: "user-1",
        name: "Admin",
        email: "admin@test.com",
        role: "admin",
      },
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("handles user lookup failures", async () => {
    jwt.verify.mockReturnValue({ userId: "user-1" });
    User.findById.mockReturnValue({
      select: jest.fn().mockRejectedValue(new Error("db down")),
    });
    const req = createReq({ headers: { authorization: "Bearer token" } });
    const res = createRes();
    const next = createNext();

    await verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invalid or expired token",
    });
  });
});
