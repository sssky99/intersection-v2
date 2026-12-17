import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Next.js preserves JSX for its own compiler. Transform it for component tests.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: [
      {
        find: "@/components",
        replacement: fileURLToPath(new URL("./components", import.meta.url)),
      },
      {
        find: "@/lib",
        replacement: fileURLToPath(new URL("./lib", import.meta.url)),
      },
      {
        find: "@",
        replacement: fileURLToPath(new URL("./src", import.meta.url)),
      },
    ],
  },
});
