import { defineConfig } from "vitest/config";

// Unit tests sit next to the code. test/ needs the running test stack:
// see deployment/scripts/test.sh.
export default defineConfig({
  test: {
    include: [process.env.TEST_ORIGIN ? "test/**/*.test.ts" : "src/**/*.spec.ts"],
    // The tests share one running system and its login limits.
    fileParallelism: !process.env.TEST_ORIGIN,
  },
});
