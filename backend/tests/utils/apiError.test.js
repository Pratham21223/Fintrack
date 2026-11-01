const ApiError = require("../../utils/apiError");

describe("ApiError", () => {
  it("stores the status code and message", () => {
    const error = new ApiError(404, "Not found");

    expect(error).toBeInstanceOf(Error);
    expect(error.statusCode).toBe(404);
    expect(error.message).toBe("Not found");
  });
});
