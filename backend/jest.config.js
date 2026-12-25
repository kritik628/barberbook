module.exports = {
  testEnvironment: "node",
  setupFiles: ["<rootDir>/tests/env.js"],
  globalSetup: "<rootDir>/tests/global-setup.js",
  testMatch: ["<rootDir>/tests/**/*.test.js"],
  testTimeout: 30000,
  collectCoverageFrom: ["src/**/*.js", "!src/server.js"],
  // CI fails if the booking engine ever drops below this.
  coverageThreshold: { "./src/services/": { statements: 70, lines: 70 } },
};
