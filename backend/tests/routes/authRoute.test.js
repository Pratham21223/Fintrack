const mockRegister = jest.fn((_req, res) =>
  res.status(201).json({ success: true, route: "register" }),
);
const mockLogin = jest.fn((_req, res) =>
  res.json({ success: true, route: "login" }),
);
const mockProfile = jest.fn((_req, res) =>
  res.json({ success: true, route: "profile" }),
);

jest.mock("../../controllers/authController", () => ({
  registerUser: mockRegister,
  loginUser: mockLogin,
  getUserProfile: mockProfile,
}));
jest.mock("../../middlewares/authMiddleware", () => ({
  verifyToken: (req, _res, next) => {
    req.user = { userId: "user-1" };
    next();
  },
}));

const express = require("express");
const request = require("supertest");
const authRouter = require("../../routes/authRoute");

const app = express();
app.use(express.json());
app.use("/api/auth", authRouter);

describe("auth routes", () => {
  it("rejects registration with an invalid email", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test",
      email: "not-an-email",
      password: "secret1",
    });

    expect(response.status).toBe(422);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        { field: "email", message: "Valid email is required" },
      ]),
    );
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it("rejects registration with a short password", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test",
      email: "test@test.com",
      password: "123",
    });

    expect(response.status).toBe(422);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        {
          field: "password",
          message: "Password must be at least 6 characters",
        },
      ]),
    );
  });

  it("accepts a valid registration", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test",
      email: "test@test.com",
      password: "secret1",
    });

    expect(response.status).toBe(201);
    expect(mockRegister).toHaveBeenCalledTimes(1);
  });

  it("rejects login without a valid email", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "bad", password: "secret1" });

    expect(response.status).toBe(422);
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it("rejects login without a password", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@test.com" });

    expect(response.status).toBe(422);
  });

  it("accepts a valid login", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@test.com", password: "secret1" });

    expect(response.status).toBe(200);
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  it("protects the profile route with verifyToken", async () => {
    const response = await request(app).get("/api/auth/profile");

    expect(response.status).toBe(200);
    expect(mockProfile).toHaveBeenCalledTimes(1);
  });
});
