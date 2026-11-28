module.exports = {
    preset: "jest-expo",
    testEnvironment: "node",
    testMatch: ["<rootDir>/src/integration-tests/**/*.integration.test.ts"],
    setupFiles: ["<rootDir>/src/integration-tests/setupSupabase.js"],
    maxWorkers: 1,
    testTimeout: 30000,
}
