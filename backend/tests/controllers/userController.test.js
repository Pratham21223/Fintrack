jest.mock("../../models/userModel", () => ({
  User: {
    find: jest.fn(),
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
  },
}));

const { User } = require("../../models/userModel");
const {
  getAllUsers,
  updateUserRole,
  toggleUserStatus,
} = require("../../controllers/userController");
const { createReq, createRes, createNext } = require("../helpers/mocks");

describe("user controller", () => {
  describe("getAllUsers", () => {
    it("returns users without passwords", async () => {
      const users = [{ _id: "user-1", name: "Admin" }];
      User.find.mockReturnValue({
        select: jest.fn().mockResolvedValue(users),
      });
      const req = createReq();
      const res = createRes();
      const next = createNext();

      await getAllUsers(req, res, next);

      expect(User.find).toHaveBeenCalledWith();
      expect(res.json).toHaveBeenCalledWith({ success: true, data: users });
    });

    it("passes errors to next", async () => {
      const error = new Error("lookup failed");
      User.find.mockReturnValue({
        select: jest.fn().mockRejectedValue(error),
      });
      const req = createReq();
      const res = createRes();
      const next = createNext();

      await getAllUsers(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("updateUserRole", () => {
    it("prevents admins from changing their own role", async () => {
      const req = createReq({
        params: { id: "user-1" },
        body: { role: "viewer" },
        user: { userId: "user-1" },
      });
      const res = createRes();
      const next = createNext();

      await updateUserRole(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Cannot change your own role",
      });
      expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it("returns 404 when the user is missing", async () => {
      User.findByIdAndUpdate.mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });
      const req = createReq({
        params: { id: "missing" },
        body: { role: "viewer" },
        user: { userId: "admin-1" },
      });
      const res = createRes();
      const next = createNext();

      await updateUserRole(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "User not found",
      });
    });

    it("updates a user role", async () => {
      const user = { _id: "user-2", role: "analyst" };
      User.findByIdAndUpdate.mockReturnValue({
        select: jest.fn().mockResolvedValue(user),
      });
      const req = createReq({
        params: { id: "user-2" },
        body: { role: "analyst" },
        user: { userId: "admin-1" },
      });
      const res = createRes();
      const next = createNext();

      await updateUserRole(req, res, next);

      expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
        "user-2",
        { role: "analyst" },
        { new: true, runValidators: true },
      );
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Role updated to analyst",
        data: user,
      });
    });

    it("passes errors to next", async () => {
      const error = new Error("update failed");
      User.findByIdAndUpdate.mockImplementation(() => {
        throw error;
      });
      const req = createReq({
        params: { id: "user-2" },
        body: { role: "analyst" },
        user: { userId: "admin-1" },
      });
      const res = createRes();
      const next = createNext();

      await updateUserRole(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("toggleUserStatus", () => {
    it("prevents admins from deactivating themselves", async () => {
      const req = createReq({
        params: { id: "user-1" },
        user: { userId: "user-1" },
      });
      const res = createRes();
      const next = createNext();

      await toggleUserStatus(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Cannot deactivate your own account",
      });
    });

    it("returns 404 when the user is missing", async () => {
      User.findById.mockResolvedValue(null);
      const req = createReq({
        params: { id: "missing" },
        user: { userId: "admin-1" },
      });
      const res = createRes();
      const next = createNext();

      await toggleUserStatus(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "User not found",
      });
    });

    it("deactivates an active user", async () => {
      const user = {
        _id: "user-2",
        name: "Analyst",
        isActive: true,
        save: jest.fn().mockResolvedValue(),
      };
      User.findById.mockResolvedValue(user);
      const req = createReq({
        params: { id: "user-2" },
        user: { userId: "admin-1" },
      });
      const res = createRes();
      const next = createNext();

      await toggleUserStatus(req, res, next);

      expect(user.isActive).toBe(false);
      expect(user.save).toHaveBeenCalledTimes(1);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "User deactivated",
        data: { id: "user-2", name: "Analyst", isActive: false },
      });
    });

    it("activates an inactive user", async () => {
      const user = {
        _id: "user-2",
        name: "Analyst",
        isActive: false,
        save: jest.fn().mockResolvedValue(),
      };
      User.findById.mockResolvedValue(user);
      const req = createReq({
        params: { id: "user-2" },
        user: { userId: "admin-1" },
      });
      const res = createRes();
      const next = createNext();

      await toggleUserStatus(req, res, next);

      expect(user.isActive).toBe(true);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "User activated",
        data: { id: "user-2", name: "Analyst", isActive: true },
      });
    });

    it("passes errors to next", async () => {
      const error = new Error("lookup failed");
      User.findById.mockRejectedValue(error);
      const req = createReq({
        params: { id: "user-2" },
        user: { userId: "admin-1" },
      });
      const res = createRes();
      const next = createNext();

      await toggleUserStatus(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
