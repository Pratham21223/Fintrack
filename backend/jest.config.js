module.exports = {
  testEnvironment: "node",
  clearMocks: true,
  restoreMocks: true,
  coverageDirectory: "coverage",
  collectCoverageFrom: [
    "config/**/*.js",
    "controllers/**/*.js",
    "middlewares/**/*.js",
    "models/**/*.js",
    "utils/**/*.js",
    "!**/node_modules/**",
  ],
};
