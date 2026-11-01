const mockSave = jest.fn();
const mockUserConstructor = jest.fn(function (data) {
  this._id = "user-1";
  this.name = data.name;
  this.email = data.email;
  this.role = data.role || "viewer";
  this.save = mockSave;
});
mockUserConstructor.findOne = jest.fn();
mockUserConstructor.findById = jest.fn();

jest.mock("../../models/userModel", () => ({
  User: mockUserConstructor,
}));
jest.mock("bcryptjs", () => ({ compare: jest.fn() }));
jest.mock("jsonwebtoken", () => ({ sign: jest.fn(() => "signed-token") }));

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../../config");
const {
  registerUser,
  loginUser,
  getUserProfile,
} = require("../../controllers/authController");
const { createReq, createRes, createNext } = require("../helpers/mocks");

describe("auth controller", () => {
  describe("registerUser", () => {
    it("requires name, email, and password", async () => {
      const req = createReq({ body: { email: "test@test.com" } });
      const res = createRes();
      const next = createNext();

      await registerUser(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "All fields are required",
      });
      expect(mockUserConstructor.findOne).not.toHaveBeenCalled();
    });

    it("rejects an existing email", async () => {
      mockUserConstructor.findOne.mockResolvedValue({ _id: "existing" });
      const req = createReq({
        body: { name: "Test", email: "test@test.com", password: "secret1" },
      });
      const res = createRes();
      const next = createNext();

      await registerUser(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Email already registered",
      });
    });

    it("creates a user and returns the public fields", async () => {
      mockUserConstructor.findOne.mockResolvedValue(null);
      mockSave.mockResolvedValue();
      const req = createReq({
        body: { name: "Test", email: "test@test.com", password: "secret1" },
      });
      const res = createRes();
      const next = createNext();

      await registerUser(req, res, next);

      expect(mockUserConstructor).toHaveBeenCalledWith({
        name: "Test",
        email: "test@test.com",
        password: "secret1",
      });
      expect(mockSave).toHaveBeenCalledTimes(1);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "User registered successfully",
        data: {
          id: "user-1",
          name: "Test",
          email: "test@test.com",
          role: "viewer",
        },
      });
    });

    it("passes save errors to next", async () => {
      const error = new Error("save failed");
      mockUserConstructor.findOne.mockResolvedValue(null);
      mockSave.mockRejectedValue(error);
      const req = createReq({
        body: { name: "Test", email: "test@test.com", password: "secret1" },
      });
      const res = createRes();
      const next = createNext();

      await registerUser(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("loginUser", () => {
    it("rejects unknown users", async () => {
      mockUserConstructor.findOne.mockResolvedValue(null);
      const req = createReq({
        body: { email: "missing@test.com", password: "secret1" },
      });
      const res = createRes();
      const next = createNext();

      await loginUser(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Invalid email or password",
      });
    });

    it("rejects deactivated users", async () => {
      mockUserConstructor.findOne.mockResolvedValue({
        _id: "user-1",
        isActive: false,
      });
      const req = createReq({
        body: { email: "test@test.com", password: "secret1" },
      });
      const res = createRes();
      const next = createNext();

      await loginUser(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Account is deactivated",
      });
    });

    it("rejects an incorrect password", async () => {
      mockUserConstructor.findOne.mockResolvedValue({
        _id: "user-1",
        isActive: true,
        password: "hashed",
      });
      bcrypt.compare.mockResolvedValue(false);
      const req = createReq({
        body: { email: "test@test.com", password: "wrong" },
      });
      const res = createRes();
      const next = createNext();

      await loginUser(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Invalid email or password",
      });
    });

    it("returns a token and user on success", async () => {
      const user = {
        _id: "user-1",
        name: "Admin",
        email: "admin@test.com",
        password: "hashed",
        role: "admin",
        isActive: true,
      };
      mockUserConstructor.findOne.mockResolvedValue(user);
      bcrypt.compare.mockResolvedValue(true);
      const req = createReq({
        body: { email: "admin@test.com", password: "secret1" },
      });
      const res = createRes();
      const next = createNext();

      await loginUser(req, res, next);

      expect(jwt.sign).toHaveBeenCalledWith(
        { userId: "user-1", role: "admin" },
        expect.any(String),
        { expiresIn: config.jwt.expiresIn },
      );
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Login successful",
        data: {
          token: "signed-token",
          user: {
            id: "user-1",
            name: "Admin",
            email: "admin@test.com",
            role: "admin",
          },
        },
      });
    });

    it("passes login errors to next", async () => {
      const error = new Error("lookup failed");
      mockUserConstructor.findOne.mockRejectedValue(error);
      const req = createReq({ body: { email: "x@test.com", password: "x" } });
      const res = createRes();
      const next = createNext();

      await loginUser(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getUserProfile", () => {
    it("returns the current user profile", async () => {
      const profile = { _id: "user-1", name: "Admin" };
      mockUserConstructor.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue(profile),
      });
      const req = createReq({ user: { userId: "user-1" } });
      const res = createRes();
      const next = createNext();

      await getUserProfile(req, res, next);

      expect(mockUserConstructor.findById).toHaveBeenCalledWith("user-1");
      expect(res.json).toHaveBeenCalledWith({ success: true, data: profile });
    });

    it("returns 404 when the user is missing", async () => {
      mockUserConstructor.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });
      const req = createReq({ user: { userId: "missing" } });
      const res = createRes();
      const next = createNext();

      await getUserProfile(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "User not found",
      });
    });

    it("passes lookup errors to next", async () => {
      const error = new Error("lookup failed");
      mockUserConstructor.findById.mockReturnValue({
        select: jest.fn().mockRejectedValue(error),
      });
      const req = createReq({ user: { userId: "user-1" } });
      const res = createRes();
      const next = createNext();

      await getUserProfile(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
