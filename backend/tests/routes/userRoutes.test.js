const mockList = jest.fn((_req, res) =>
  res.json({ success: true, route: "list" }),
);
const mockRole = jest.fn((_req, res) =>
  res.json({ success: true, route: "role" }),
);
const mockStatus = jest.fn((_req, res) =>
  res.json({ success: true, route: "status" }),
);

jest.mock("../../controllers/userController", () => ({
  getAllUsers: mockList,
  updateUserRole: mockRole,
  toggleUserStatus: mockStatus,
}));
jest.mock("../../middlewares/authMiddleware", () => ({
  verifyToken: (req, _res, next) => {
    req.user = {
      userId: "admin-1",
      role: req.headers["x-test-role"] || "admin",
    };
    next();
  },
}));

const express = require("express");
const request = require("supertest");
const userRouter = require("../../routes/userRoutes");

const app = express();
app.use(express.json());
app.use("/api/users", userRouter);

describe("user routes", () => {
  it("lists users for admins", async () => {
    const response = await request(app).get("/api/users");

    expect(response.status).toBe(200);
    expect(mockList).toHaveBeenCalledTimes(1);
  });

  it("forbids non-admins", async () => {
    const response = await request(app)
      .get("/api/users")
      .set("x-test-role", "analyst");

    expect(response.status).toBe(403);
    expect(mockList).not.toHaveBeenCalled();
  });

  it("rejects invalid roles", async () => {
    const response = await request(app)
      .patch("/api/users/user-2/role")
      .send({ role: "superadmin" });

    expect(response.status).toBe(422);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        {
          field: "role",
          message: "Role must be viewer, analyst, or admin",
        },
      ]),
    );
  });

  it("updates a valid role", async () => {
    const response = await request(app)
      .patch("/api/users/user-2/role")
      .send({ role: "analyst" });

    expect(response.status).toBe(200);
    expect(mockRole).toHaveBeenCalledTimes(1);
  });

  it("toggles user status", async () => {
    const response = await request(app).patch("/api/users/user-2/status");

    expect(response.status).toBe(200);
    expect(mockStatus).toHaveBeenCalledTimes(1);
  });
});
