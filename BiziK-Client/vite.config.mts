import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // keep the old REACT_APP_API variable name so .env and Netlify settings still work
  envPrefix: ["VITE_", "REACT_APP_"],
  build: { outDir: "build" },
  test: { environment: "jsdom", globals: true, setupFiles: "./src/setupTests.ts" },
});
