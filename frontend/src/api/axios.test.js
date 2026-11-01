import API from "./axios";

const requestInterceptor = API.interceptors.request.handlers[0].fulfilled;
const responseRejected = API.interceptors.response.handlers[0].rejected;

describe("axios client", () => {
  const originalLocation = window.location;

  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, "location", {
      configurable: true,
      writable: true,
      value: { href: "" },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      writable: true,
      value: originalLocation,
    });
  });

  it("uses a relative API base URL", () => {
    expect(API.defaults.baseURL).toBe("/api");
  });

  it("attaches the stored bearer token to requests", () => {
    localStorage.setItem("token", "abc123");

    const config = requestInterceptor({ headers: {} });

    expect(config.headers.Authorization).toBe("Bearer abc123");
  });

  it("does not attach an authorization header without a token", () => {
    const config = requestInterceptor({ headers: {} });

    expect(config.headers.Authorization).toBeUndefined();
  });

  it("clears the session when the API returns 401", async () => {
    localStorage.setItem("token", "abc123");
    localStorage.setItem("user", '{"name":"Admin"}');

    await expect(
      responseRejected({ response: { status: 401 } }),
    ).rejects.toEqual({ response: { status: 401 } });

    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("passes non-401 errors through without clearing the session", async () => {
    localStorage.setItem("token", "abc123");
    const error = { response: { status: 500 } };

    await expect(responseRejected(error)).rejects.toBe(error);

    expect(localStorage.getItem("token")).toBe("abc123");
  });
});
