const authorize = require("../../middlewares/rbac");
const { createReq, createRes, createNext } = require("../helpers/mocks");

describe("authorize middleware", () => {
  it("rejects requests without a user", () => {
    const req = createReq();
    const res = createRes();
    const next = createNext();

    authorize("admin")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Access denied. Required role(s): admin",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects users without an allowed role", () => {
    const req = createReq({ user: { role: "viewer" } });
    const res = createRes();
    const next = createNext();

    authorize("analyst", "admin")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Access denied. Required role(s): analyst, admin",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("allows users with an allowed role", () => {
    const req = createReq({ user: { role: "analyst" } });
    const res = createRes();
    const next = createNext();

    authorize("analyst", "admin")(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });
});
