import { defineConfig, devices } from "@playwright/test";
import viteConfig from "./vite.config.js";

const port = 4177;
const baseURL = `http://127.0.0.1:${port}${viteConfig.base}`;
const chrome = devices["Desktop Chrome"];
const iphone = { ...devices["iPhone 13"], viewport: { width: 390, height: 920 } };
const liveSpec = "**/live.spec.js";
const visualSpec = "**/visual.spec.js";
const desktop = { testIgnore: [liveSpec, visualSpec, "**/*.mobile.spec.js"] };
const mobile = { testIgnore: [liveSpec, visualSpec, "**/*.desktop.spec.js"] };

const localProjects = [
  { name: "chromium", use: chrome, ...desktop },
  { name: "mobile-webkit", use: iphone, ...mobile },
  { name: "firefox", default: false, use: devices["Desktop Firefox"], ...desktop, grepInvert: /@cdp/ },
  { name: "webkit", default: false, use: devices["Desktop Safari"], ...desktop, grepInvert: /@cdp/ },
  { name: "android", default: false, use: devices["Pixel 7"], ...mobile },
  { name: "phone-320", default: false, use: devices["iPhone SE"], ...mobile },
  { name: "tablet", default: false, use: devices["iPad Mini"], ...mobile },
  { name: "visual-desktop", default: false, use: chrome, testMatch: visualSpec },
  { name: "visual-mobile", default: false, use: iphone, testMatch: visualSpec },
];

export default defineConfig({
  testDir: "./e2e",
  updateSnapshots: "none",
  snapshotPathTemplate: "{testDir}/snapshots/{projectName}/{arg}{ext}",
  // Allow color rounding on curved edges without permitting a single visibly changed pixel.
  expect: { toHaveScreenshot: { threshold: 1 / 255, maxDiffPixels: 0, scale: "css" } },
  projects: [
    // Start one shared preview for local projects only, never for the deployed site.
    {
      name: "preview",
      testMatch: [],
      webServer: {
        command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
        url: baseURL,
        reuseExistingServer: false,
      },
    },
    ...localProjects.map(project => ({
      ...project,
      dependencies: ["preview"],
      use: { ...project.use, baseURL },
    })),
    { name: "live", default: false, use: chrome, testMatch: liveSpec },
  ],
});
