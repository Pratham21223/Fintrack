jest.mock("express-validator", () => ({ validationResult: jest.fn() }));

const { validationResult } = require("express-validator");
const validate = require("../../middlewares/validate");
const { createReq, createRes, createNext } = require("../helpers/mocks");

describe("validate middleware", () => {
  it("calls next when there are no validation errors", () => {
    validationResult.mockReturnValue({ isEmpty: () => true });
    const req = createReq();
    const res = createRes();
    const next = createNext();

    validate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("returns 422 with mapped validation errors", () => {
    validationResult.mockReturnValue({
      isEmpty: () => false,
      array: () => [
        { path: "email", msg: "Valid email is required" },
        { path: "password", msg: "Password is required" },
      ],
    });
    const req = createReq();
    const res = createRes();
    const next = createNext();

    validate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Validation failed",
      errors: [
        { field: "email", message: "Valid email is required" },
        { field: "password", message: "Password is required" },
      ],
    });
    expect(next).not.toHaveBeenCalled();
  });
});
