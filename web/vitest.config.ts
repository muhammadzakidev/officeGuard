import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Allow testing server-only modules in Vitest
      "server-only": path.resolve(__dirname, "./src/test/empty.ts"),
    },
  },
  test: {
    environment: "node",
  },
});
