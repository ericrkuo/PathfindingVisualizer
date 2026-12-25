import { env } from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const preview = env.PAGES_PREVIEW_PR;

export default defineConfig({
  plugins: [react()],
  base: preview ? `/PathfindingVisualizer/pr-preview/pr-${preview}/` : "/PathfindingVisualizer/",
  build: { outDir: "build" },
});
