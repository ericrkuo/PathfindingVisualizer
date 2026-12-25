import { defineConfig, devices } from "@playwright/test";
import viteConfig from "./vite.config.js";

const port = 4177;
const baseURL = `http://127.0.0.1:${port}${viteConfig.base}`;

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: "chromium",
      use: devices["Desktop Chrome"],
      testIgnore: "**/*.mobile.spec.js",
    },
    {
      name: "mobile-webkit",
      use: { ...devices["iPhone 13"], viewport: { width: 390, height: 920 } },
      testIgnore: "**/*.desktop.spec.js",
    },
  ],
});
