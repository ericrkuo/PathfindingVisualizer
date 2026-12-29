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

`npm test` checks searches, visit traces, comparison playback, mazes and board editing in Node.js. The browser tests build the app and start a separate preview server for desktop Chromium and mobile WebKit. Install the browsers once and repeat the install after upgrading Playwright.

## GitHub Pages

CI uses Node.js 24 to run `npm ci`, lint, unit tests and both Playwright projects. The check still appears as `build (14.x)` because `master` requires that exact name.

For a pull request from this repository into `master`, CI publishes the tested build at `/PathfindingVisualizer/pr-preview/pr-<number>/`. A comment on the PR includes the public link and a QR code. New commits refresh the preview, and closing or merging the PR removes it. Fork and Dependabot PRs run the checks without publishing.

To test a preview path locally, set `PAGES_PREVIEW_PR` to a PR number before running `npm run test:e2e`. Unset it to return to the production path.

CD runs the same checks on `master` and publishes the tested build to the root of `gh-pages`, preserving open previews. Keep Pages set to **Deploy from a branch** (`gh-pages`, `/`). To redeploy, run **CD** on `master` in GitHub Actions or use `npm run deploy` with GitHub CLI. Neither publishes uncommitted local files.

## Original algorithms

The [original searches and notes](archive/Algorithms/) and [maze generators](archive/Mazes/) are preserved unchanged from [baf3175](https://github.com/ericrkuo/PathfindingVisualizer/tree/baf3175328e023cd946079c08b171d7caf677827/src), including comments and earlier drafts. They're for reading, not a standalone app. The visualizer and **Info & code** use the current implementations in [src](src/).

Created by Ryan L. and Eric K. Inspired by [Clement Mihailescu's Pathfinding Visualizer](https://clementmihailescu.github.io/Pathfinding-Visualizer/).
