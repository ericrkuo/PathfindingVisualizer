# Pathfinding Visualizer

[Open the visualizer](https://ericrkuo.github.io/PathfindingVisualizer/) to compare seven search algorithms on the same maze. Each horizontal or vertical move costs one step.

## Run locally

Use Node.js 22.13+ on the 22.x line, or Node.js 24 or newer, with npm.

```sh
npm ci
npm start
```

Open the URL printed by Vite (normally `http://localhost:5173/PathfindingVisualizer/`). To try the production bundle locally, run `npm run build` followed by `npm run preview`. Vite writes to `build` and serves assets under `/PathfindingVisualizer/` to match GitHub Pages.

## Explore a route

The sample shows an A* result. Press **Visualize** to replay it, or choose another algorithm. Newly visited cells grow from dots through turquoise into green squares. A gold line marks the route; a red wave means there is no path. **Clear path** keeps the walls and markers. **Clear board** removes the walls too.

Choose **Info** beside the algorithm to read its original **How it works** description. The preview highlights comments in the JavaScript the visualizer runs, including the shared search and grid helpers.

Choose **Recursive division** in the maze menu to watch the first wall sweep from left to right. Each block starts 10 ms after the previous one and settles over 200 ms. During maze or search playback, use **Pause**, **Resume**, or **Skip to end**.

The seven mazes from **Winding maze** to **A\* trap** always leave a route to the finish. Winding and braided corridors spread out from the start, and **Mirror maze** runs a relative of Conway's Game of Life. **A\* trap** keeps only the barriers that make A\* search more cells, so try it in **Compare** against Dijkstra. Comments in [generators.js](src/Mazes/generators.js) explain how each one works.

Drag to draw walls, or begin a stroke on a wall to erase. In either **Draw** or **Erase**, drag the start arrow or finish flag to an open cell with your mouse or finger. With the grid focused, use the arrow keys to move, Space to apply the tool, and S or F to place a marker. Undo reverses a whole stroke.

## Inspect and compare searches

**Step by step** starts paused at the first visit. Use **Next**, **Back**, or the slider to inspect a cell, its neighbors, and the queue, stack, or layer the search is working through. **Play** continues from that visit. Jump to the last visit to see the route, or go back to inspect a decision again.

Try the untouched Step by step sample with BFS. At step 23, the search reaches E3 from D3. F3 joins the back of the queue, but A3 is next because it was queued earlier.

**Compare** runs two algorithms on the same walls and markers. Choose an algorithm above each grid and press **Run both**. Each search visits one cell per tick until it finishes. The results compare cells visited and moves in each route, not execution time. Editing either grid clears both results without rerunning the searches.

The opening sample fits each view. Once you edit a board or run a search, you can switch views with that same maze. Switching stops playback but keeps your algorithm choices and undo history.

## Local checks

```sh
npm run lint
npm test
npx playwright install chromium webkit
npm run test:e2e
```

`npm test` checks all seven searches against an independent shortest-distance calculation on every 3x3 wall layout with opposite-corner endpoints (128 cases) and 512 seeded mazes. Every route must be legal, and every search must agree on reachability. Only A*, Dijkstra, BFS, IDDFS and bidirectional BFS must return a shortest route. The suite also covers visit traces, comparison playback, maze generation and board editing.

`npm run test:e2e` builds the app and starts a preview server for desktop Chromium and mobile WebKit. For the extra projects, install Firefox with `npx playwright install firefox` and run `npm run test:expanded`. This adds Firefox, desktop WebKit, Android Chromium, a 320px phone and a tablet. Repeat the browser installs after upgrading Playwright.

### Visual baselines

The [desktop](e2e/snapshots/visual-desktop/) and [mobile](e2e/snapshots/visual-mobile/) references capture the opening page, both themes, the growing search wave, the route, recursive division, Step by step, Compare and no path. The tests pause the clock and seed the maze generator so the same frame and walls appear on each run.

Use the same Linux browser image as CI to avoid differences in font rendering on Windows. From the repository root in PowerShell with Docker Desktop running Linux containers and a credential-free npm registry URL:

```powershell
$image = 'mcr.microsoft.com/playwright:v1.66.0-noble@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe'
docker run --rm --init --platform linux/amd64 --shm-size=1g -w /work -v "${PWD}:/work" `
  -v /work/node_modules -v /work/build -e "npm_config_registry=$(npm config get registry)" `
  $image bash -c 'npm ci --no-audit --no-fund && npx --no-install playwright install --only-shell chromium webkit && npm run build && npm run test:visual'
```

The image supplies the Linux libraries and fonts. Playwright reuses matching browsers and downloads any revisions required by the lockfile that the image lacks. The container keeps Linux dependencies and build files separate from the host.

CI compares only. A small per-pixel color threshold (`1 / 255`) accommodates rounding on curved borders; no pixels above that threshold are allowed. Review differences in `test-results/` locally or the `visual-differences` CI artifact. To accept an intentional visual change, replace `npm run test:visual` inside the command with `npm run test:visual -- --update-snapshots`. Review the changed PNGs and rerun without the update flag.

## GitHub Pages

CI uses Node.js 24 to run `npm ci`, lint, unit tests, the two main browser projects and visual comparisons at `/PathfindingVisualizer/`. PRs then rebuild and rerun the main browser projects at the nested preview path, so the `site` artifact is the tested preview. Scheduled (09:17 UTC daily) and manual **CI** runs also exercise the extra browser projects. The check still appears as `build (14.x)` because `master` requires that exact name.

For a pull request from this repository into `master`, CI publishes the tested build at `/PathfindingVisualizer/pr-preview/pr-<number>/`. A comment on the PR includes the public link and a QR code. New commits refresh the preview, and closing or merging the PR removes it. Fork and Dependabot PRs run the checks without publishing.

To test a preview path locally, set `PAGES_PREVIEW_PR` to a PR number before running `npm run test:e2e`. Unset it to return to the production path.

CD tests `master` and publishes the production build to the root of `gh-pages`, preserving open previews. It waits for Pages to build that `gh-pages` commit and compares the live HTML with the `site` artifact. A read-only browser job then checks the deployed scripts, styles, fonts, search, **Step by step** and **Compare**. Failure after publication fails CD; it does not roll the site back.

npm updates from Dependabot, including major versions, merge automatically once CI passes, and CD then deploys them. To hold one back, choose **Disable auto-merge** on its PR. GitHub Actions updates still need a manual merge. Dependabot waits seven days before proposing a new npm release, except for security fixes.

To repeat the live check, download the deployed **CD** run's `site` artifact into an empty `build/` directory. Set `PAGES_URL` to `https://ericrkuo.github.io/PathfindingVisualizer/` and run `npm run test:live`. This command neither rebuilds nor starts a local server.

Keep Pages set to **Deploy from a branch** (`gh-pages`, `/`). To redeploy, run **CD** on `master` in GitHub Actions or use `npm run deploy` with GitHub CLI. Neither publishes uncommitted local files.

## Original algorithms

The [original searches and notes](archive/Algorithms/) and [maze generators](archive/Mazes/) are preserved unchanged from [baf3175](https://github.com/ericrkuo/PathfindingVisualizer/tree/baf3175328e023cd946079c08b171d7caf677827/src), including comments and earlier drafts. They're for reading, not a standalone app. The visualizer and **Info & code** use the current implementations in [src](src/).

Created by Ryan L. and Eric K. Inspired by [Clement Mihailescu's Pathfinding Visualizer](https://clementmihailescu.github.io/Pathfinding-Visualizer/).
